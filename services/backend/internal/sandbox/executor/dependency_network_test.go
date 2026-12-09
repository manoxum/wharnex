package executor

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/godependencies"
)

func TestNetworkGoModDownloadPersistsAcrossFreshWorkspaces(t *testing.T) {
	persistentCache := t.TempDir()
	firstTarget := t.TempDir()
	firstCache := filepath.Join(firstTarget, ".kernl", "go-mod")
	modulePath := filepath.Join("example.invalid", "cached@v1.0.0", "module.go")
	if err := os.MkdirAll(filepath.Dir(filepath.Join(firstCache, modulePath)), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(firstCache, modulePath), []byte("package cached\n"), 0o444); err != nil {
		t.Fatal(err)
	}
	first := contracts.Workspace{Path: firstTarget, GoModuleCachePath: persistentCache}
	download := domain.CommandSpec{Argv: []string{"go", "mod", "download"}, Cwd: ".", Network: true}
	if err := godependencies.MarkNetworkReady(first, download); err != nil {
		t.Fatal(err)
	}

	secondTarget := t.TempDir()
	second := contracts.Workspace{Path: secondTarget, SourcePath: t.TempDir(), GoModuleCachePath: persistentCache}
	if err := prepareCommandDependencies(second, download); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(secondTarget, ".kernl", "go-mod", modulePath))
	if err != nil {
		t.Fatalf("a fresh sandbox did not reuse the approved private Go cache: %v", err)
	}
	if string(data) != "package cached\n" {
		t.Fatalf("persisted module content = %q", data)
	}
}

func TestPreparedGoDependenciesSupportOfflineVerification(t *testing.T) {
	if _, err := exec.LookPath("go"); err != nil {
		t.Skip("go is not installed")
	}
	cacheBytes, err := exec.Command("go", "env", "GOMODCACHE").Output()
	if err != nil {
		t.Skip("Go module cache is unavailable")
	}
	const moduleDir = "github.com/skip2/go-qrcode@v0.0.0-20200617195104-da1b6568686e"
	if _, err := os.Stat(filepath.Join(strings.TrimSpace(string(cacheBytes)), moduleDir)); err != nil {
		t.Skip("fixture module is not present in the host cache")
	}
	source := t.TempDir()
	target := t.TempDir()
	goMod := "module offline.example/check\n\ngo 1.23\n\nrequire github.com/skip2/go-qrcode v0.0.0-20200617195104-da1b6568686e\n"
	goSum := "github.com/skip2/go-qrcode v0.0.0-20200617195104-da1b6568686e h1:MRM5ITcdelLK2j1vwZ3Je0FKVCfqOLp5zO6trqMLYs0=\n" +
		"github.com/skip2/go-qrcode v0.0.0-20200617195104-da1b6568686e/go.mod h1:XV66xRDqSt+GTGFMVlhk3ULuV0y9ZmzeVGR4mloJI3M=\n"
	testSource := "package check\nimport (\"testing\"; qrcode \"github.com/skip2/go-qrcode\")\nfunc TestCached(t *testing.T) { if _, err := qrcode.Encode(\"ok\", qrcode.Medium, 64); err != nil { t.Fatal(err) } }\n"
	for name, content := range map[string]string{"go.mod": goMod, "go.sum": goSum, "cache_test.go": testSource} {
		if err := os.WriteFile(filepath.Join(source, name), []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(target, name), []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	workspace := contracts.Workspace{Path: target, SourcePath: source}
	if err := prepareCommandDependencies(workspace, domain.CommandSpec{Argv: []string{"go", "test", "./..."}, Cwd: "."}); err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command("go", "test", "./...")
	cmd.Dir = target
	cmd.Env = append(os.Environ(), "GOPROXY=off", "GOMODCACHE="+filepath.Join(target, ".kernl", "go-mod"))
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("offline verification failed after hydration: %v: %s", err, output)
	}
}

func TestGoDependencyInventoryDoesNotMutateHostGoSum(t *testing.T) {
	if _, err := exec.LookPath("go"); err != nil {
		t.Skip("go is not installed")
	}
	cacheBytes, err := exec.Command("go", "env", "GOMODCACHE").Output()
	if err != nil {
		t.Skip("Go module cache is unavailable")
	}
	const moduleDir = "github.com/skip2/go-qrcode@v0.0.0-20200617195104-da1b6568686e"
	if _, err := os.Stat(filepath.Join(strings.TrimSpace(string(cacheBytes)), moduleDir)); err != nil {
		t.Skip("fixture module is not present in the host cache")
	}
	source := t.TempDir()
	target := t.TempDir()
	goMod := "module offline.example/gosum\n\ngo 1.23\n\nrequire github.com/skip2/go-qrcode v0.0.0-20200617195104-da1b6568686e\n"
	goSum := "github.com/skip2/go-qrcode v0.0.0-20200617195104-da1b6568686e h1:MRM5ITcdelLK2j1vwZ3Je0FKVCfqOLp5zO6trqMLYs0=\n" +
		"github.com/skip2/go-qrcode v0.0.0-20200617195104-da1b6568686e/go.mod h1:XV66xRDqSt+GTGFMVlhk3ULuV0y9ZmzeVGR4mloJI3M=\n"
	testSource := "package gosum\nimport (\"testing\"; qrcode \"github.com/skip2/go-qrcode\")\nfunc TestCached(t *testing.T) { if _, err := qrcode.Encode(\"ok\", qrcode.Medium, 64); err != nil { t.Fatal(err) } }\n"
	if err := os.WriteFile(filepath.Join(source, "go.mod"), []byte(goMod), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(source, "go.sum"), []byte(goSum), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(source, "cache_test.go"), []byte(testSource), 0o600); err != nil {
		t.Fatal(err)
	}
	before, err := os.ReadFile(filepath.Join(source, "go.sum"))
	if err != nil {
		t.Fatal(err)
	}
	if err := prepareCommandDependencies(contracts.Workspace{Path: target, SourcePath: source}, domain.CommandSpec{Argv: []string{"go", "build", "./..."}, Cwd: "."}); err != nil {
		t.Fatal(err)
	}
	after, err := os.ReadFile(filepath.Join(source, "go.sum"))
	if err != nil {
		t.Fatal(err)
	}
	if string(before) != string(after) {
		t.Fatalf("sandbox preparation rewrote the host go.sum:\nbefore:\n%s\nafter:\n%s", before, after)
	}
}
