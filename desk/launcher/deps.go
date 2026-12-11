package main

// Dependências nativas de terceiros (PostgreSQL, MinIO/Silo): descarregadas no primeiro arranque para Data/deps,
// verificadas por sha256 (config/deps.json) e extraídas com proteção contra caminhos fora do destino.

import (
	"archive/tar"
	"archive/zip"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/manoxum/wharnex/desk/launcher/dependencies"
	"github.com/manoxum/wharnex/desk/launcher/runtimeenv"
	"io"
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

type depPlatform struct {
	URL    string `json:"url"`
	SHA256 string `json:"sha256"`
	Strip  int    `json:"strip"`  // componentes de caminho a remover (como tar --strip-components)
	Binary string `json:"binary"` // caminho relativo que tem de existir depois de extraído
}

type depSpec struct {
	Version   string                 `json:"version"`
	Platforms map[string]depPlatform `json:"platforms"`
}

func loadDeps(manifest string) (map[string]depSpec, error) {
	b, err := os.ReadFile(manifest)
	if err != nil {
		return nil, err
	}
	var m map[string]depSpec
	if err := json.Unmarshal(b, &m); err != nil {
		return nil, fmt.Errorf("%s: %w", manifest, err)
	}
	return m, nil
}

func currentPlatform() string { return runtime.GOOS + "-" + runtime.GOARCH }

func depDir(p Paths, name string) string { return filepath.Join(p.Deps, name) }

func depInstalled(p Paths, name string, spec depSpec) bool {
	b, err := os.ReadFile(filepath.Join(depDir(p, name), ".version"))
	return err == nil && strings.TrimSpace(string(b)) == spec.Version
}

// ensureDeps instala as dependências em falta. WHARNEX_DESK_DEPS_BASE (testes/espelho interno) substitui o
// prefixo https://github.com/ dos URLs. Dependências já instaladas (mesma versão) não são tocadas.
func ensureDeps(p Paths, progress func(string)) error {
	deps, err := loadDeps(p.DepsManifest)
	if err != nil {
		return err
	}
	names := make([]string, 0, len(deps))
	for n := range deps {
		names = append(names, n)
	}
	for _, name := range dependencies.RequiredNames(names, runtimeenv.DatabaseEngine(p.Data, mergedEnv(p))) {
		spec := deps[name]
		if depInstalled(p, name, spec) {
			continue
		}
		plat, ok := spec.Platforms[currentPlatform()]
		if !ok {
			return fmt.Errorf("dependência %s sem build para %s", name, currentPlatform())
		}
		progress(fmt.Sprintf("A instalar %s %s…", name, spec.Version))
		if err := installDep(p, name, spec, plat, func(pct int) { progress(fmt.Sprintf("A descarregar %s %s… %d%%", name, spec.Version, pct)) }); err != nil {
			return fmt.Errorf("%s: %w", name, err)
		}
		log.Printf("dependência %s %s instalada", name, spec.Version)
	}
	return nil
}

func installDep(p Paths, name string, spec depSpec, plat depPlatform, pct func(int)) error {
	if plat.SHA256 == "" {
		return errors.New("sha256 em falta no manifesto: recusado instalar sem verificação")
	}
	url := plat.URL
	if base := os.Getenv("WHARNEX_DESK_DEPS_BASE"); base != "" {
		url = strings.TrimRight(base, "/") + "/" + path.Base(plat.URL)
	}
	tmp, err := os.MkdirTemp(p.Deps, ".dl-"+name+"-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(tmp)
	archive := filepath.Join(tmp, path.Base(plat.URL))
	if err := download(url, archive, plat.SHA256, pct); err != nil {
		return err
	}
	stage := filepath.Join(tmp, "x")
	if err := extractArchiveTo(archive, stage, plat.Strip); err != nil {
		return err
	}
	if plat.Binary != "" {
		if st, err := os.Stat(filepath.Join(stage, filepath.FromSlash(plat.Binary))); err != nil || st.IsDir() {
			return fmt.Errorf("pacote sem %s", plat.Binary)
		}
	}
	if err := os.WriteFile(filepath.Join(stage, ".version"), []byte(spec.Version+"\n"), 0o644); err != nil {
		return err
	}
	dest := depDir(p, name)
	os.RemoveAll(dest)
	return os.Rename(stage, dest)
}

// download descarrega url para dst e confere o sha256 (hex) ao mesmo tempo.
func download(url, dst, wantSHA string, pct func(int)) error {
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("User-Agent", "wharnex-desk-launcher")
	resp, err := (&http.Client{Timeout: 30 * time.Minute}).Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("%s → HTTP %d", url, resp.StatusCode)
	}
	f, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer f.Close()
	h := sha256.New()
	var done int64
	last := -1
	buf := make([]byte, 256*1024)
	for {
		n, rerr := resp.Body.Read(buf)
		if n > 0 {
			f.Write(buf[:n])
			h.Write(buf[:n])
			done += int64(n)
			if resp.ContentLength > 0 && pct != nil {
				if v := int(done * 100 / resp.ContentLength); v != last {
					last = v
					pct(v)
				}
			}
		}
		if rerr == io.EOF {
			break
		}
		if rerr != nil {
			return rerr
		}
	}
	if got := hex.EncodeToString(h.Sum(nil)); !strings.EqualFold(got, strings.TrimPrefix(wantSHA, "sha256:")) {
		return fmt.Errorf("sha256 inválido (esperado %s, obtido %s)", wantSHA, got)
	}
	return nil
}

// safeTarget valida o nome de uma entrada (após strip) e devolve o destino dentro de dest.
func safeTarget(name, dest string, strip int) (string, bool, error) {
	name = strings.ReplaceAll(name, "\\", "/")
	if strings.HasPrefix(name, "/") || strings.Contains(name, ":") {
		return "", false, fmt.Errorf("caminho inválido no pacote: %q", name)
	}
	parts := strings.Split(strings.TrimPrefix(name, "./"), "/")
	for _, s := range parts {
		if s == ".." {
			return "", false, fmt.Errorf("caminho inválido no pacote: %q", name)
		}
	}
	if len(parts) <= strip {
		return "", true, nil
	}
	rel := strings.Join(parts[strip:], "/")
	if rel == "" || rel == "." {
		return "", true, nil
	}
	target := filepath.Join(dest, filepath.FromSlash(rel))
	if !strings.HasPrefix(target, filepath.Clean(dest)+string(os.PathSeparator)) {
		return "", false, fmt.Errorf("caminho fora do destino: %q", name)
	}
	return target, false, nil
}

func extractArchiveTo(archive, dest string, strip int) error {
	if err := os.MkdirAll(dest, 0o755); err != nil {
		return err
	}
	if strings.HasSuffix(archive, ".zip") {
		return unzipTo(archive, dest, strip)
	}
	return untarTo(archive, dest, strip)
}

func unzipTo(archive, dest string, strip int) error {
	zr, err := zip.OpenReader(archive)
	if err != nil {
		return err
	}
	defer zr.Close()
	for _, f := range zr.File {
		target, skip, err := safeTarget(f.Name, dest, strip)
		if err != nil {
			return err
		}
		if skip {
			continue
		}
		if f.FileInfo().IsDir() {
			if err := os.MkdirAll(target, 0o755); err != nil {
				return err
			}
			continue
		}
		if !f.Mode().IsRegular() {
			return fmt.Errorf("entrada não regular no pacote: %q", f.Name)
		}
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			return err
		}
		if err := copyZipFile(f, target); err != nil {
			return err
		}
	}
	return nil
}

// untarTo extrai .tar.gz: diretórios, ficheiros regulares (bit de execução preservado) e links simbólicos
// relativos que ficam dentro de dest (as libs do PostgreSQL usam-nos).
func untarTo(archive, dest string, strip int) error {
	f, err := os.Open(archive)
	if err != nil {
		return err
	}
	defer f.Close()
	gz, err := gzip.NewReader(f)
	if err != nil {
		return err
	}
	defer gz.Close()
	tr := tar.NewReader(gz)
	for {
		h, err := tr.Next()
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
		target, skip, err := safeTarget(h.Name, dest, strip)
		if err != nil {
			return err
		}
		if skip {
			continue
		}
		switch h.Typeflag {
		case tar.TypeDir:
			if err := os.MkdirAll(target, 0o755); err != nil {
				return err
			}
		case tar.TypeReg:
			if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
				return err
			}
			mode := os.FileMode(0o644)
			if h.FileInfo().Mode()&0o111 != 0 {
				mode = 0o755
			}
			out, err := os.OpenFile(target, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, mode)
			if err != nil {
				return err
			}
			if _, err := io.Copy(out, tr); err != nil {
				out.Close()
				return err
			}
			if err := out.Close(); err != nil {
				return err
			}
		case tar.TypeSymlink:
			if path.IsAbs(h.Linkname) || strings.Contains(h.Linkname, ":") {
				return fmt.Errorf("link absoluto no pacote: %q → %q", h.Name, h.Linkname)
			}
			resolved := filepath.Join(filepath.Dir(target), filepath.FromSlash(h.Linkname))
			if !strings.HasPrefix(resolved, filepath.Clean(dest)+string(os.PathSeparator)) {
				return fmt.Errorf("link fora do destino: %q → %q", h.Name, h.Linkname)
			}
			if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
				return err
			}
			os.Remove(target)
			if err := os.Symlink(h.Linkname, target); err != nil {
				return err
			}
		case tar.TypeLink:
			// Hardlink: o destino é um caminho do próprio arquivo (já extraído) e tem de ficar dentro de dest.
			src, skipSrc, err := safeTarget(h.Linkname, dest, strip)
			if err != nil || skipSrc {
				return fmt.Errorf("hardlink inválido: %q → %q", h.Name, h.Linkname)
			}
			if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
				return err
			}
			os.Remove(target)
			if err := os.Link(src, target); err != nil {
				if err := copyFile(src, target); err != nil {
					return err
				}
			}
		default:
			// pax headers, etc.: ignorados
		}
	}
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	st, err := in.Stat()
	if err != nil {
		return err
	}
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, st.Mode().Perm())
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}
