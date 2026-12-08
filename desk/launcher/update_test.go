package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestCompareVersions(t *testing.T) {
	cases := []struct {
		a, b string
		want int
	}{{"1.0.0", "1.0.0", 0}, {"v1.2", "1.2.0.0", 0}, {"1.10.0", "1.9.9", 1}, {"0.0.0.0", "0.0.0.1", -1}, {"2.0.0-rc1", "1.9", 1}}
	for _, c := range cases {
		if got := compareVersions(c.a, c.b); got != c.want {
			t.Errorf("compare(%s,%s)=%d want %d", c.a, c.b, got, c.want)
		}
	}
}

func makeZip(t *testing.T, files map[string]string) []byte {
	t.Helper()
	path := filepath.Join(t.TempDir(), "p.zip")
	f, _ := os.Create(path)
	zw := zip.NewWriter(f)
	for n, c := range files {
		w, _ := zw.Create(n)
		w.Write([]byte(c))
	}
	zw.Close()
	f.Close()
	b, _ := os.ReadFile(path)
	return b
}

func makeTarGz(t *testing.T, files map[string]string) []byte {
	t.Helper()
	path := filepath.Join(t.TempDir(), "p.tar.gz")
	f, _ := os.Create(path)
	gz := gzip.NewWriter(f)
	tw := tar.NewWriter(gz)
	for n, c := range files {
		tw.WriteHeader(&tar.Header{Name: n, Mode: 0o755, Size: int64(len(c)), Typeflag: tar.TypeReg})
		tw.Write([]byte(c))
	}
	tw.Close()
	gz.Close()
	f.Close()
	b, _ := os.ReadFile(path)
	return b
}

// makePkg gera o pacote no formato da plataforma atual (zip no Windows, tar.gz no resto).
func makePkg(t *testing.T, files map[string]string) []byte {
	if archiveExt() == ".zip" {
		return makeZip(t, files)
	}
	return makeTarGz(t, files)
}

func TestExtractTarGzRejectsSlipLinksAndSkipsProtected(t *testing.T) {
	dir := t.TempDir()
	tp := filepath.Join(dir, "bad.tar.gz")
	os.WriteFile(tp, makeTarGz(t, map[string]string{"../evil.txt": "x"}), 0o644)
	if err := extractTarGz(tp, filepath.Join(dir, "s")); err == nil {
		t.Fatal("esperava erro de path traversal")
	}
	// symlink recusado
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	tw := tar.NewWriter(gz)
	tw.WriteHeader(&tar.Header{Name: "bin/ln", Typeflag: tar.TypeSymlink, Linkname: "/etc/passwd"})
	tw.Close()
	gz.Close()
	os.WriteFile(tp, buf.Bytes(), 0o644)
	if err := extractTarGz(tp, filepath.Join(dir, "l")); err == nil {
		t.Fatal("esperava recusa de symlink")
	}
	os.WriteFile(tp, makeTarGz(t, map[string]string{"bin/a": "a", "data/db": "no", "deps/x": "no", "logs/x": "no"}), 0o644)
	st := filepath.Join(dir, "ok")
	if err := extractTarGz(tp, st); err != nil {
		t.Fatal(err)
	}
	for _, n := range []string{"data/db", "deps/x", "logs/x"} {
		if _, err := os.Stat(filepath.Join(st, n)); err == nil {
			t.Fatalf("%s não devia ser extraído", n)
		}
	}
	if fi, err := os.Stat(filepath.Join(st, "bin", "a")); err != nil || fi.Mode()&0o100 == 0 && runtime.GOOS != "windows" {
		t.Fatalf("bin/a em falta ou sem bit de execução: %v", err)
	}
}

func TestExtractZipRejectsSlipAndSkipsProtected(t *testing.T) {
	dir := t.TempDir()
	zp := filepath.Join(dir, "bad.zip")
	os.WriteFile(zp, makeZip(t, map[string]string{"../evil.txt": "x"}), 0o644)
	if err := extractZip(zp, filepath.Join(dir, "s")); err == nil {
		t.Fatal("esperava erro de zip-slip")
	}
	os.WriteFile(zp, makeZip(t, map[string]string{"bin/a.exe": "a", "data/db": "no", "deps/pg": "no"}), 0o644)
	st := filepath.Join(dir, "ok")
	if err := extractZip(zp, st); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(st, "data", "db")); err == nil {
		t.Fatal("data/ não devia ser extraído")
	}
	if _, err := os.Stat(filepath.Join(st, "bin", "a.exe")); err != nil {
		t.Fatal(err)
	}
}

func TestApplyStageRollback(t *testing.T) {
	root, stage := t.TempDir(), t.TempDir()
	os.MkdirAll(filepath.Join(root, "bin"), 0o755)
	os.WriteFile(filepath.Join(root, "bin", "old.exe"), []byte("old"), 0o755)
	os.WriteFile(filepath.Join(root, "wharnex-desk.exe"), []byte("oldmain"), 0o755)
	os.MkdirAll(filepath.Join(stage, "bin"), 0o755)
	os.WriteFile(filepath.Join(stage, "bin", "new.exe"), []byte("new"), 0o755)
	// "wharnex-desk.exe" no stage é uma pasta → o destino (ficheiro) existe, mas o rename de dir sobre ficheiro falha
	os.MkdirAll(filepath.Join(stage, "zz", "x"), 0o755)
	os.WriteFile(filepath.Join(stage, "zz", "x", "f"), []byte("1"), 0o644)
	os.WriteFile(filepath.Join(root, "zz"), []byte("ficheiro a bloquear MkdirAll"), 0o644)
	if _, err := applyStage(stage, root); err == nil {
		t.Fatal("esperava falha")
	}
	if b, _ := os.ReadFile(filepath.Join(root, "bin", "old.exe")); string(b) != "old" {
		t.Fatalf("bin não revertido: %q", b)
	}
	if b, _ := os.ReadFile(filepath.Join(root, "zz")); string(b) != "ficheiro a bloquear MkdirAll" {
		t.Fatalf("zz não revertido: %q", b)
	}
}

func TestEndToEndUpdate(t *testing.T) {
	pkg := makePkg(t, map[string]string{"bin/wharnex-supervisor.exe": "v2", "wharnex-desk.exe": "main2", "config/supervisor.template.json": `{"root":"${ROOT}"}`, "data/x": "no"})
	sum := sha256.Sum256(pkg)
	asset := "wharnex-desk-2.0.0-" + platform + archiveExt()
	var srv *httptest.Server
	mux := http.NewServeMux()
	mux.HandleFunc("/repos/acme/releases/releases", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode([]map[string]any{
			{"tag_name": "other-v9.0.0"},
			{"tag_name": "wharnex-desk-v1.5.0", "prerelease": true},
			{"tag_name": "wharnex-desk-v2.0.0", "assets": []map[string]string{
				{"name": "wharnex-desk-2.0.0-otheros-arm64.tar.gz", "browser_download_url": srv.URL + "/dl/decoy"}, // outra plataforma: ignorada
				{"name": asset, "browser_download_url": srv.URL + "/dl/" + asset},
				{"name": "SHA256SUMS", "browser_download_url": srv.URL + "/dl/SHA256SUMS"}}},
			{"tag_name": "wharnex-desk-v1.0.0"},
		})
	})
	mux.HandleFunc("/dl/"+asset, func(w http.ResponseWriter, r *http.Request) { w.Write(pkg) })
	var sums string
	mux.HandleFunc("/dl/SHA256SUMS", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, sums) })
	srv = httptest.NewServer(mux)
	defer srv.Close()
	t.Setenv("WHARNEX_DESK_UPDATE_API", srv.URL)

	root := t.TempDir()
	os.MkdirAll(filepath.Join(root, "bin"), 0o755)
	os.MkdirAll(filepath.Join(root, "data"), 0o755)
	os.WriteFile(filepath.Join(root, "bin", "wharnex-supervisor.exe"), []byte("v1"), 0o755)
	os.WriteFile(filepath.Join(root, "data", "keep"), []byte("keep"), 0o644)
	os.WriteFile(filepath.Join(root, "version.json"), []byte(`{"project":"wharnex-desk","version":"1.0.0","repo":"acme/releases"}`), 0o644)
	p := Paths{Root: root}

	in, rel := findUpdate(p)
	if rel == nil || rel.version != "2.0.0" {
		t.Fatalf("release errada: %+v", rel)
	}
	sums = "deadbeef  " + asset + "\n"
	if err := applyUpdate(p, *in, rel, func(string) {}); err == nil {
		t.Fatal("sha256 errado devia falhar")
	}
	if b, _ := os.ReadFile(filepath.Join(root, "bin", "wharnex-supervisor.exe")); string(b) != "v1" {
		t.Fatal("instalação alterada apesar do sha256 inválido")
	}
	sums = hex.EncodeToString(sum[:]) + "  " + asset + "\n"
	if err := applyUpdate(p, *in, rel, func(string) {}); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(filepath.Join(root, "bin", "wharnex-supervisor.exe")); string(b) != "v2" {
		t.Fatal("binário não atualizado")
	}
	if b, _ := os.ReadFile(filepath.Join(root, "data", "keep")); string(b) != "keep" {
		t.Fatal("data/ alterado")
	}
	if got, _ := readInstalled(p); got.Version != "2.0.0" {
		t.Fatalf("version.json: %+v", got)
	}
	if _, rel := findUpdate(p); rel != nil {
		t.Fatal("já atualizado não devia devolver release")
	}
}
