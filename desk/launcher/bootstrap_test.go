package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func testPaths(t *testing.T) Paths {
	t.Helper()
	root, data := t.TempDir(), t.TempDir()
	t.Setenv("WHARNEX_DESK_ROOT", root)
	t.Setenv("WHARNEX_DESK_DATA", data)
	return resolvePaths()
}

func TestSecretsGeneratedOnceAndPreserved(t *testing.T) {
	f := filepath.Join(t.TempDir(), "config", "secrets.env")
	os.MkdirAll(filepath.Dir(f), 0o700)
	created, err := ensureSecrets(f)
	if err != nil || !created {
		t.Fatalf("created=%v err=%v", created, err)
	}
	first := parseEnvFile(f)
	for k, n := range secretSpec {
		if len(first[k]) != n {
			t.Errorf("%s: comprimento %d, esperado %d", k, len(first[k]), n)
		}
		if strings.Trim(first[k], secretAlphabet) != "" {
			t.Errorf("%s com caracteres fora do alfabeto", k)
		}
	}
	if created, _ := ensureSecrets(f); created {
		t.Fatal("segundo arranque não devia regenerar")
	}
	if got := parseEnvFile(f); got["WHARNESS_DATABASE_PASSWORD"] != first["WHARNESS_DATABASE_PASSWORD"] {
		t.Fatal("segredo alterado")
	}
	if runtime.GOOS != "windows" {
		if st, _ := os.Stat(f); st.Mode().Perm() != 0o600 {
			t.Fatalf("permissões %v", st.Mode().Perm())
		}
	}
	// segredo em falta é acrescentado sem tocar nos restantes
	os.WriteFile(f, []byte("WHARNESS_DATABASE_PASSWORD=fixa\nOUTRA=x"), 0o600)
	if created, _ := ensureSecrets(f); !created {
		t.Fatal("devia acrescentar os em falta")
	}
	got := parseEnvFile(f)
	if got["WHARNESS_DATABASE_PASSWORD"] != "fixa" || got["OUTRA"] != "x" || got["WHARNESS_TUNNEL_API_TOKEN"] == "" {
		t.Fatalf("%v", got)
	}
}

func TestMergedEnvPrecedence(t *testing.T) {
	p := testPaths(t)
	os.MkdirAll(p.Config, 0o700)
	os.WriteFile(p.Secrets, []byte("WHARNESS_DATABASE_PASSWORD=s\nHARNESS_PLANNER=secret"), 0o600)
	os.WriteFile(p.SetupEnv, []byte("HARNESS_PLANNER=openai\nHARNESS_SANDBOX=\nWHARNEX_PORT_GATEWAY=7777"), 0o600)
	m := mergedEnv(p)
	if m["HARNESS_PLANNER"] != "openai" || m["HARNESS_SANDBOX"] != "docker" || m["WHARNEX_URL"] != "http://127.0.0.1:7777" {
		t.Fatalf("%v", m)
	}
	if gatewayPort(p) != 7777 || gatewayAddr(p) != "127.0.0.1:7777" {
		t.Fatal("porta do gateway")
	}
}

func tgz(t *testing.T, entries []tar.Header, bodies map[string]string) []byte {
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	tw := tar.NewWriter(gz)
	for _, h := range entries {
		h := h
		body := bodies[h.Name]
		h.Size = int64(len(body))
		if h.Typeflag != tar.TypeReg {
			h.Size = 0
		}
		if err := tw.WriteHeader(&h); err != nil {
			t.Fatal(err)
		}
		if h.Typeflag == tar.TypeReg {
			tw.Write([]byte(body))
		}
	}
	tw.Close()
	gz.Close()
	return buf.Bytes()
}

func TestExtractTarStripExecAndSymlink(t *testing.T) {
	data := tgz(t, []tar.Header{
		{Name: "pg-17/", Typeflag: tar.TypeDir, Mode: 0o755},
		{Name: "pg-17/bin/postgres", Typeflag: tar.TypeReg, Mode: 0o755},
		{Name: "pg-17/lib/libx.so.1", Typeflag: tar.TypeReg, Mode: 0o644},
		{Name: "pg-17/lib/libx.so", Typeflag: tar.TypeSymlink, Linkname: "libx.so.1"},
		{Name: "pg-17/lib/libx-copy", Typeflag: tar.TypeLink, Linkname: "pg-17/lib/libx.so.1"},
	}, map[string]string{"pg-17/bin/postgres": "bin", "pg-17/lib/libx.so.1": "lib"})
	f := filepath.Join(t.TempDir(), "a.tar.gz")
	os.WriteFile(f, data, 0o644)
	dest := filepath.Join(t.TempDir(), "d")
	if err := extractArchiveTo(f, dest, 1); err != nil {
		t.Fatal(err)
	}
	st, err := os.Stat(filepath.Join(dest, "bin", "postgres"))
	if err != nil || (runtime.GOOS != "windows" && st.Mode()&0o100 == 0) {
		t.Fatalf("binário: %v %v", err, st)
	}
	if b, err := os.ReadFile(filepath.Join(dest, "lib", "libx.so")); err != nil || string(b) != "lib" {
		t.Fatalf("symlink: %v %q", err, b)
	}
	if b, err := os.ReadFile(filepath.Join(dest, "lib", "libx-copy")); err != nil || string(b) != "lib" {
		t.Fatalf("hardlink: %v %q", err, b)
	}
}

func TestExtractRejectsEscapes(t *testing.T) {
	cases := map[string][]tar.Header{
		"dotdot":          {{Name: "../x", Typeflag: tar.TypeReg, Mode: 0o644}},
		"absolute":        {{Name: "/etc/x", Typeflag: tar.TypeReg, Mode: 0o644}},
		"linkout":         {{Name: "l", Typeflag: tar.TypeSymlink, Linkname: "../../etc/passwd"}},
		"linkabs":         {{Name: "l", Typeflag: tar.TypeSymlink, Linkname: "/etc/passwd"}},
		"hardlinkout":     {{Name: "h", Typeflag: tar.TypeLink, Linkname: "../x"}},
		"hardlinkmissing": {{Name: "h", Typeflag: tar.TypeLink, Linkname: "nao-existe"}},
	}
	for name, hs := range cases {
		f := filepath.Join(t.TempDir(), "a.tar.gz")
		os.WriteFile(f, tgz(t, hs, nil), 0o644)
		if err := extractArchiveTo(f, filepath.Join(t.TempDir(), "d"), 0); err == nil {
			t.Errorf("%s: devia ser recusado", name)
		}
	}
	var zb bytes.Buffer
	zw := zip.NewWriter(&zb)
	w, _ := zw.Create("../evil")
	w.Write([]byte("x"))
	zw.Close()
	zf := filepath.Join(t.TempDir(), "a.zip")
	os.WriteFile(zf, zb.Bytes(), 0o644)
	if err := extractArchiveTo(zf, filepath.Join(t.TempDir(), "d"), 0); err == nil {
		t.Error("zip-slip aceite")
	}
}

func TestEnsureDepsDownloadsVerifiesAndSkips(t *testing.T) {
	bin := "silo"
	if runtime.GOOS == "windows" {
		bin = "silo.exe"
	}
	pkg := tgz(t, []tar.Header{{Name: bin, Typeflag: tar.TypeReg, Mode: 0o755}}, map[string]string{bin: "#!fake"})
	sum := sha256.Sum256(pkg)
	hits := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits++
		w.Write(pkg)
	}))
	defer srv.Close()
	t.Setenv("WHARNEX_DESK_DEPS_BASE", srv.URL)
	p := testPaths(t)
	os.MkdirAll(p.Deps, 0o700)
	os.MkdirAll(filepath.Dir(p.DepsManifest), 0o755)
	write := func(sha string) {
		m := map[string]depSpec{"silo": {Version: "v1", Platforms: map[string]depPlatform{
			currentPlatform(): {URL: "https://example.invalid/x/silo.tar.gz", SHA256: sha, Binary: bin}}}}
		b, _ := json.Marshal(m)
		os.WriteFile(p.DepsManifest, b, 0o644)
	}
	write("")
	if err := ensureDeps(p, func(string) {}); err == nil {
		t.Fatal("sem sha256 devia recusar")
	}
	write(strings.Repeat("0", 64))
	if err := ensureDeps(p, func(string) {}); err == nil || !strings.Contains(err.Error(), "sha256") {
		t.Fatalf("sha errado: %v", err)
	}
	if _, err := os.Stat(filepath.Join(p.Deps, "silo")); err == nil {
		t.Fatal("instalou com sha errado")
	}
	write(hex.EncodeToString(sum[:]))
	if err := ensureDeps(p, func(string) {}); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(p.Deps, "silo", bin)); err != nil {
		t.Fatal(err)
	}
	before := hits
	if err := ensureDeps(p, func(string) {}); err != nil || hits != before {
		t.Fatalf("segundo arranque não devia descarregar (hits %d→%d, err %v)", before, hits, err)
	}
}

func TestRenderSupervisorConfigKeepsPlaceholders(t *testing.T) {
	p := testPaths(t)
	os.MkdirAll(p.Config, 0o700)
	os.MkdirAll(filepath.Dir(p.Template), 0o755)
	os.WriteFile(p.Template, []byte(`{"root":"${ROOT}","data":"${DATA}","procs":[{"name":"a","cmd":"${DATA}/x${EXE}","env":{"K":"${SEGREDO}"}}]}`), 0o644)
	if err := renderSupervisorConfig(p); err != nil {
		t.Fatal(err)
	}
	var doc struct {
		Root, Data string
		Procs      []struct{ Cmd string }
	}
	b, _ := os.ReadFile(p.SupervisorCfg)
	json.Unmarshal(b, &doc)
	if doc.Root != filepath.ToSlash(p.Root) || doc.Data != filepath.ToSlash(p.Data) || doc.Procs[0].Cmd != "${DATA}/x${EXE}" {
		t.Fatalf("%s", b)
	}
}

func TestShippedTemplateAndDepsManifestAreValid(t *testing.T) {
	tpl := filepath.Join("..", "config", "supervisor.template.json")
	b, err := os.ReadFile(tpl)
	if err != nil {
		t.Fatal(err)
	}
	var doc struct {
		Procs []struct {
			Name string
			Env  map[string]string
		}
		Gateways []struct{ Listen string }
	}
	if err := json.Unmarshal(b, &doc); err != nil {
		t.Fatal(err)
	}
	for _, g := range doc.Gateways {
		if !strings.HasPrefix(g.Listen, "127.0.0.1:") {
			t.Errorf("gateway fora de loopback: %s", g.Listen)
		}
	}
	deps, err := loadDeps(filepath.Join("..", "config", "deps.json"))
	if err != nil {
		t.Fatal(err)
	}
	for n, d := range deps {
		for plat, pl := range d.Platforms {
			if len(pl.SHA256) != 64 || !strings.HasPrefix(pl.URL, "https://") || pl.Binary == "" {
				t.Errorf("%s/%s: entrada inválida %+v", n, plat, pl)
			}
		}
	}
}

func TestHermeticEnvDropsInheritedWharnexConfig(t *testing.T) {
	in := []string{"PATH=/bin", "HOME=/h", "WHARNESS_ROOT=/x", "HARNESS_HOST_PTY_SOCKET=/s", "WHARNEX_URL=u", "WHARNESS_DESKTOP_USER_DATA_DIR=/p", "WHARNEX_DESK_DATA=/d", "OPENAI_API_KEY=k"}
	got := strings.Join(hermeticEnv(in), " ")
	for _, bad := range []string{"WHARNESS_ROOT", "HARNESS_HOST_PTY_SOCKET", "WHARNEX_URL", "WHARNESS_DESKTOP"} {
		if strings.Contains(got, bad) {
			t.Errorf("%s herdado", bad)
		}
	}
	for _, ok := range []string{"PATH=/bin", "HOME=/h", "WHARNEX_DESK_DATA=/d", "OPENAI_API_KEY=k"} {
		if !strings.Contains(got, ok) {
			t.Errorf("%s perdido", ok)
		}
	}
}
