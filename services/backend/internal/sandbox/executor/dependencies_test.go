package executor

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/godependencies"
	"kernl.local/harness/backend/internal/sandbox/nodecontext"
	"kernl.local/harness/backend/internal/sandbox/workspacecopy"
)

func TestPrepareCommandDependenciesExplainsMissingNodeModules(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "package.json"), []byte(`{"scripts":{"build":"tsc --noEmit"}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	ws, err := workspacecopy.Copy(root)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(ws.Path)
	err = prepareCommandDependencies(ws, domain.CommandSpec{Argv: []string{"npm", "run", "build"}, Cwd: "."})
	if !errors.Is(err, nodecontext.ErrUnavailable) {
		t.Fatalf("expected sandbox dependency acquisition sentinel, got %v", err)
	}
}

func TestNodeDependencyInstallCommandSelectsNearestSupportedLockfile(t *testing.T) {
	root := t.TempDir()
	packageDir := filepath.Join(root, "services", "app")
	if err := os.MkdirAll(packageDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "pnpm-lock.yaml"), []byte("lockfileVersion: '9.0'\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(packageDir, "package.json"), []byte(`{"scripts":{"build":"vite build"}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	argv, cwd, err := nodeDependencyInstallCommand(root, "services/app")
	if err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(argv, " "); got != "pnpm install --frozen-lockfile" {
		t.Fatalf("unexpected acquisition command: %s", got)
	}
	if cwd != "." {
		t.Fatalf("workspace lockfile should install from root, got %q", cwd)
	}
}

func TestNodeDependencyInstallCommandRequiresDeterministicLockfile(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "package.json"), []byte(`{"scripts":{"test":"vitest"}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	_, _, err := nodeDependencyInstallCommand(root, ".")
	if err == nil || !strings.Contains(err.Error(), "supported lockfile") {
		t.Fatalf("missing lockfile must block automatic acquisition, got %v", err)
	}
}

func TestTransientNodeDependencyFetchRecognizesObservedCorepackDNSFailure(t *testing.T) {
	diagnostic := "Error when performing the request to https://registry.npmjs.org/pnpm/latest: getaddrinfo EAI_AGAIN registry.npmjs.org"
	if !transientNodeDependencyFetch(diagnostic) {
		t.Fatalf("observed Corepack registry outage was not recognized: %s", diagnostic)
	}
}

func TestLocalRunnerNpmRunUsesHydratedNodeModules(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	if _, err := exec.LookPath("npm"); err != nil {
		t.Skip("npm is not installed")
	}
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "package.json"), []byte(`{"name":"sandbox-deps-test","version":"1.0.0","scripts":{"build":"tsc --noEmit"}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	binDir := filepath.Join(root, "node_modules", ".bin")
	pkgDir := filepath.Join(root, "node_modules", "typescript", "bin")
	if err := os.MkdirAll(binDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(pkgDir, 0o755); err != nil {
		t.Fatal(err)
	}
	fakeTSC := filepath.Join(pkgDir, "tsc")
	if err := os.WriteFile(fakeTSC, []byte("#!/bin/sh\necho hydrated-tsc\nexit 0\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink("../typescript/bin/tsc", filepath.Join(binDir, "tsc")); err != nil {
		t.Fatal(err)
	}

	runner := NewLocalRunner()
	workspace, err := runner.Prepare(context.Background(), root)
	if err != nil {
		t.Fatal(err)
	}
	defer runner.Cleanup(workspace)
	result, err := runner.Run(context.Background(), workspace, domain.CommandSpec{
		Argv:              []string{"npm", "run", "build"},
		Cwd:               ".",
		TimeoutSeconds:    30,
		ExpectedExitCodes: []int{0},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !result.Success || !strings.Contains(result.Stdout, "hydrated-tsc") {
		t.Fatalf("npm build did not use hydrated dependencies: success=%v stdout=%q stderr=%q", result.Success, result.Stdout, result.Stderr)
	}
}

func TestGoDependencyPreparationFailsOfflineBeforeRunnerExecution(t *testing.T) {
	if _, err := exec.LookPath("go"); err != nil {
		t.Skip("go is not installed")
	}
	source := t.TempDir()
	target := t.TempDir()
	goMod := "module example.invalid/offline\n\ngo 1.23\n\nrequire example.invalid/definitely-missing v1.0.0\n"
	if err := os.WriteFile(filepath.Join(source, "go.mod"), []byte(goMod), 0o600); err != nil {
		t.Fatal(err)
	}
	// The missing module must actually be part of the build list — a go.mod
	// requirement with no importing source file can be silently skipped by
	// `go mod download` (no `all` pattern), which would make this test pass
	// for the wrong reason and stay green even if `all` were reintroduced.
	offlineSource := "package offline\n\nimport _ \"example.invalid/definitely-missing\"\n"
	if err := os.WriteFile(filepath.Join(source, "offline.go"), []byte(offlineSource), 0o600); err != nil {
		t.Fatal(err)
	}
	err := prepareCommandDependencies(contracts.Workspace{Path: target, SourcePath: source}, domain.CommandSpec{Argv: []string{"go", "test", "./..."}, Cwd: "."})
	if !errors.Is(err, contracts.ErrOfflineDependenciesUnavailable) {
		t.Fatalf("expected an offline dependency preflight error, got %v", err)
	}
	if strings.Contains(strings.ToLower(err.Error()), "network is unreachable") {
		t.Fatalf("dependency preflight attempted network access: %v", err)
	}
	if !strings.Contains(err.Error(), "example.invalid/definitely-missing") {
		t.Fatalf("offline preflight did not name the missing module: %v", err)
	}
}

func TestNetworkGoModDownloadUnlocksFollowingOfflineVerification(t *testing.T) {
	source := t.TempDir()
	target := t.TempDir()
	goMod := "module example.invalid/network-cache\n\ngo 1.23\n\nrequire example.invalid/not-in-host-cache v1.0.0\n"
	if err := os.WriteFile(filepath.Join(source, "go.mod"), []byte(goMod), 0o600); err != nil {
		t.Fatal(err)
	}
	workspace := contracts.Workspace{Path: target, SourcePath: source}
	download := domain.CommandSpec{Argv: []string{"go", "mod", "download"}, Cwd: ".", Network: true}
	if err := godependencies.MarkNetworkReady(workspace, download); err != nil {
		t.Fatal(err)
	}
	if err := prepareCommandDependencies(workspace, domain.CommandSpec{Argv: []string{"go", "test", "./..."}, Cwd: "."}); err != nil {
		t.Fatalf("following offline verification ignored the hydrated sandbox cache: %v", err)
	}
}
