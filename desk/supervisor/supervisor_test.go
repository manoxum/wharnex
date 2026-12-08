package main

import (
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

// TestMain permite que este binário de teste faça de "processo falso" (serviço TCP, oneShot, crash).
func TestMain(m *testing.M) {
	if mode := os.Getenv("SUPERVISOR_FAKE"); mode != "" {
		switch mode {
		case "serve": // ouve em FAKE_ADDR até ser terminado
			ln, err := net.Listen("tcp", os.Getenv("FAKE_ADDR"))
			if err != nil {
				fmt.Fprintln(os.Stderr, err)
				os.Exit(3)
			}
			fmt.Println("pronto")
			for {
				c, err := ln.Accept()
				if err != nil {
					return
				}
				c.Close()
			}
		case "exit":
			os.Exit(7)
		case "ok":
			fmt.Println("feito")
			os.Exit(0)
		case "crash-after":
			time.Sleep(300 * time.Millisecond)
			os.Exit(1)
		}
		os.Exit(0)
	}
	os.Exit(m.Run())
}

func freeAddr(t *testing.T) string {
	t.Helper()
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	return l.Addr().String()
}

func fake(name, mode string, extra map[string]string) Proc {
	env := map[string]string{"SUPERVISOR_FAKE": mode}
	for k, v := range extra {
		env[k] = v
	}
	return Proc{Name: name, Cmd: os.Args[0], Args: []string{"-test.run=XXX_never"}, Env: env}
}

func TestStartOrderOneShotAndStop(t *testing.T) {
	addr := freeAddr(t)
	svc := fake("svc", "serve", map[string]string{"FAKE_ADDR": addr})
	svc.WaitTCP = addr
	once := fake("once", "ok", nil)
	once.OneShot = true
	bad := fake("bad", "exit", nil)
	bad.OneShot, bad.IgnoreExit = true, true
	cfg := &Config{Root: t.TempDir(), Data: t.TempDir(), Procs: []Proc{svc, once, bad}}
	m := newManager(cfg)
	if err := m.runAll(context.Background()); err != nil {
		t.Fatal(err)
	}
	if c, err := net.DialTimeout("tcp", addr, time.Second); err != nil {
		t.Fatalf("serviço não está a ouvir: %v", err)
	} else {
		c.Close()
	}
	m.stopAll()
	m.wg.Wait()
	if c, err := net.DialTimeout("tcp", addr, 500*time.Millisecond); err == nil {
		c.Close()
		t.Fatal("serviço continua a ouvir depois de stopAll")
	}
}

func TestOneShotFailureIsFatal(t *testing.T) {
	bad := fake("bad", "exit", nil)
	bad.OneShot = true
	m := newManager(&Config{Root: t.TempDir(), Procs: []Proc{bad}})
	if err := m.runAll(context.Background()); err == nil || !strings.Contains(err.Error(), "bad") {
		t.Fatalf("esperava falha de [bad], obtido %v", err)
	}
}

func TestCrashPropagatesUnlessOptional(t *testing.T) {
	p := fake("crash", "crash-after", nil)
	m := newManager(&Config{Root: t.TempDir(), Procs: []Proc{p}})
	if err := m.runAll(context.Background()); err != nil {
		t.Fatal(err)
	}
	select {
	case err := <-m.fatal:
		if !strings.Contains(err.Error(), "crash") {
			t.Fatal(err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("falha não propagada")
	}
	m.stopAll()

	opt := fake("opt", "crash-after", nil)
	opt.Optional = true
	m2 := newManager(&Config{Root: t.TempDir(), Procs: []Proc{opt}})
	if err := m2.runAll(context.Background()); err != nil {
		t.Fatal(err)
	}
	select {
	case err := <-m2.fatal:
		t.Fatalf("opcional não devia ser fatal: %v", err)
	case <-time.After(1500 * time.Millisecond):
	}
	m2.stopAll()
}

func TestOptionalMissingBinaryIsSkipped(t *testing.T) {
	m := newManager(&Config{Root: t.TempDir(), Procs: []Proc{{Name: "ghost", Cmd: filepath.Join(t.TempDir(), "nao-existe"), Optional: true}}})
	if err := m.runAll(context.Background()); err != nil {
		t.Fatal(err)
	}
}

func TestRestartOnFailure(t *testing.T) {
	p := fake("flaky", "crash-after", nil)
	p.Restart = "on-failure"
	m := newManager(&Config{Root: t.TempDir(), Procs: []Proc{p}})
	if err := m.runAll(context.Background()); err != nil {
		t.Fatal(err)
	}
	time.Sleep(2500 * time.Millisecond) // pelo menos um reinício
	select {
	case err := <-m.fatal:
		t.Fatalf("não devia ser fatal ainda: %v", err)
	default:
	}
	m.stopAll()
	m.wg.Wait()
}

func TestGatewayStaticProxyAndHeaders(t *testing.T) {
	var got http.Header
	var gotHost, gotPath string
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got, gotHost, gotPath = r.Header.Clone(), r.Host, r.URL.Path
		io.WriteString(w, "backend")
	}))
	defer backend.Close()
	static := t.TempDir()
	os.MkdirAll(filepath.Join(static, "assets"), 0o755)
	os.WriteFile(filepath.Join(static, "index.html"), []byte("<html>spa</html>"), 0o644)
	os.WriteFile(filepath.Join(static, "assets", "app-AbCd1234.js"), []byte("js"), 0o644)

	remote := Gateway{Name: "remote", Listen: "127.0.0.1:0", Static: static, ForwardProto: "passthrough",
		Routes: []Route{{Prefix: "/api/", Target: backend.URL, Headers: map[string]string{"X-Wharnex-Remote": "1"}}}}
	local := Gateway{Name: "local", Listen: "127.0.0.1:0", Static: static, ForwardProto: "http",
		Routes: []Route{{Prefix: "/api/", Target: backend.URL, Headers: map[string]string{"X-Wharnex-Remote": ""}}}}

	for _, tc := range []struct {
		gw      Gateway
		wantRem string
		proto   string
	}{{local, "", "http"}, {remote, "1", "https"}} {
		srv, err := buildGateway(tc.gw, os.ExpandEnv)
		if err != nil {
			t.Fatal(err)
		}
		ts := httptest.NewServer(srv.Handler)
		req, _ := http.NewRequest("GET", ts.URL+"/api/x/y", nil)
		req.Header.Set("X-Wharnex-Remote", "forjado")
		req.Header.Set("X-Forwarded-Proto", "https")
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if string(body) != "backend" || gotPath != "/api/x/y" {
			t.Fatalf("proxy falhou: %q %q", body, gotPath)
		}
		if v := got.Get("X-Wharnex-Remote"); v != tc.wantRem {
			t.Errorf("%s: X-Wharnex-Remote=%q, esperado %q", tc.gw.Name, v, tc.wantRem)
		}
		if v := got.Get("X-Forwarded-Proto"); v != tc.proto {
			t.Errorf("%s: X-Forwarded-Proto=%q, esperado %q", tc.gw.Name, v, tc.proto)
		}
		if gotHost != strings.TrimPrefix(ts.URL, "http://") || got.Get("X-Forwarded-Host") != gotHost {
			t.Errorf("Host/X-Forwarded-Host incorretos: %q %q", gotHost, got.Get("X-Forwarded-Host"))
		}
		// SPA fallback + cache
		r2, _ := http.Get(ts.URL + "/alguma/rota")
		b2, _ := io.ReadAll(r2.Body)
		r2.Body.Close()
		if !strings.Contains(string(b2), "spa") || !strings.Contains(r2.Header.Get("Cache-Control"), "no-store") {
			t.Errorf("fallback SPA: %q %v", b2, r2.Header)
		}
		r3, _ := http.Get(ts.URL + "/assets/app-AbCd1234.js")
		r3.Body.Close()
		if !strings.Contains(r3.Header.Get("Cache-Control"), "immutable") {
			t.Errorf("asset com hash sem cache imutável: %v", r3.Header)
		}
		r4, _ := http.Get(ts.URL + "/assets/em-falta.js")
		r4.Body.Close()
		if r4.StatusCode != 404 {
			t.Errorf("asset em falta devia dar 404, deu %d", r4.StatusCode)
		}
		r5, _ := http.Get(ts.URL + "/gateway-health")
		r5.Body.Close()
		if r5.StatusCode != 200 {
			t.Errorf("gateway-health %d", r5.StatusCode)
		}
		ts.Close()
	}
}

func TestGatewayBadUpstream(t *testing.T) {
	srv, _ := buildGateway(Gateway{Listen: "127.0.0.1:0", Routes: []Route{{Prefix: "/api/", Target: "http://" + freeAddr(t)}}}, os.ExpandEnv)
	ts := httptest.NewServer(srv.Handler)
	defer ts.Close()
	resp, err := http.Get(ts.URL + "/api/x")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusBadGateway {
		t.Fatalf("esperado 502, obtido %d", resp.StatusCode)
	}
}

func TestRequireLoopback(t *testing.T) {
	for addr, ok := range map[string]bool{"127.0.0.1:1": true, "localhost:1": true, "[::1]:1": true, "0.0.0.0:1": false, ":1": false, "192.168.1.5:1": false} {
		if (requireLoopback(addr) == nil) != ok {
			t.Errorf("requireLoopback(%q) = %v, esperado ok=%v", addr, requireLoopback(addr), ok)
		}
	}
}

func TestExpand(t *testing.T) {
	os.Setenv("WD_TEST_X", "vx")
	e := expander("/r", "/d")
	exe := ""
	if runtime.GOOS == "windows" {
		exe = ".exe"
	}
	if got := e("${ROOT}/a:${DATA}/b:${WD_TEST_X}/bin${EXE}"); got != "/r/a:/d/b:vx/bin"+exe {
		t.Fatal(got)
	}
}
