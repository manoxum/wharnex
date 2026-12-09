package executor

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/workspacecopy"
)

func TestLocalRunnerApplyPatchFallsBackToRecount(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "hello.txt"), []byte("a\nb\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	runner := NewLocalRunner()
	workspace, err := runner.Prepare(context.Background(), root)
	if err != nil {
		t.Fatal(err)
	}
	defer runner.Cleanup(workspace)
	patch := "diff --git a/hello.txt b/hello.txt\n--- a/hello.txt\n+++ b/hello.txt\n@@ -1,99 +1,99 @@\n-a\n+A\n b\n"
	result, err := runner.ApplyPatch(context.Background(), workspace, patch)
	if err != nil {
		t.Fatalf("recount fallback failed: %v; stderr=%s", err, result.Stderr)
	}
	data, err := os.ReadFile(filepath.Join(workspace.Path, "hello.txt"))
	if err != nil {
		t.Fatal(err)
	}
	if string(data) != "A\nb\n" {
		t.Fatalf("unexpected patched content: %q", data)
	}
}

func TestLocalRunnerApplyPatchReportsGitDiagnostic(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "hello.txt"), []byte("actual\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	runner := NewLocalRunner()
	workspace, err := runner.Prepare(context.Background(), root)
	if err != nil {
		t.Fatal(err)
	}
	defer runner.Cleanup(workspace)
	patch := "--- a/hello.txt\n+++ b/hello.txt\n@@ -1 +1 @@\n-missing\n+new\n"
	_, err = runner.ApplyPatch(context.Background(), workspace, patch)
	if err == nil || !strings.Contains(err.Error(), "patch does not apply cleanly") || !strings.Contains(err.Error(), "hello.txt") {
		t.Fatalf("expected useful git diagnostic, got %v", err)
	}
}

func TestPrepareCommandDependenciesCopiesNodeModulesLazily(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "package.json"), []byte(`{"scripts":{"build":"tsc --noEmit"}}`), 0o600); err != nil {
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
	if err := os.WriteFile(filepath.Join(pkgDir, "tsc"), []byte("#!/usr/bin/env node\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink("../typescript/bin/tsc", filepath.Join(binDir, "tsc")); err != nil {
		t.Fatal(err)
	}

	ws, err := workspacecopy.Copy(root)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(ws.Path)
	if _, err := os.Stat(filepath.Join(ws.Path, "node_modules")); !os.IsNotExist(err) {
		t.Fatal("node_modules must stay out of the initial sandbox copy")
	}

	command := domain.CommandSpec{Argv: []string{"npm", "run", "build"}, Cwd: "."}
	if err := prepareCommandDependencies(ws, command); err != nil {
		t.Fatal(err)
	}
	copiedLink := filepath.Join(ws.Path, "node_modules", ".bin", "tsc")
	target, err := os.Readlink(copiedLink)
	if err != nil {
		t.Fatalf("expected copied .bin symlink: %v", err)
	}
	resolved := filepath.Clean(filepath.Join(filepath.Dir(copiedLink), target))
	data, err := os.ReadFile(resolved)
	if err != nil {
		t.Fatalf("copied dependency target is unusable: %v", err)
	}
	if !strings.Contains(string(data), "/usr/bin/env node") {
		t.Fatalf("unexpected copied dependency: %q", data)
	}
}

func TestLocalRunnerCancellationStopsBeforeNodeDependencyHydration(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "package.json"), []byte(`{"scripts":{"build":"node -e \"process.exit(0)\""}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	moduleDir := filepath.Join(root, "node_modules", "example")
	if err := os.MkdirAll(moduleDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(moduleDir, "index.js"), []byte("module.exports = true\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	runner := NewLocalRunner()
	workspace, err := runner.Prepare(context.Background(), root)
	if err != nil {
		t.Fatal(err)
	}
	defer runner.Cleanup(workspace)

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, err = runner.Run(ctx, workspace, domain.CommandSpec{
		Argv:              []string{"npm", "run", "build"},
		Cwd:               ".",
		TimeoutSeconds:    30,
		ExpectedExitCodes: []int{0},
	})
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("canceled command returned %v", err)
	}
	if _, statErr := os.Stat(filepath.Join(workspace.Path, "node_modules")); !errors.Is(statErr, os.ErrNotExist) {
		t.Fatalf("dependency hydration continued after cancellation: %v", statErr)
	}
}

func TestCommandPreparationDeadlineHasInfrastructureSentinel(t *testing.T) {
	ctx, cancel := context.WithDeadline(context.Background(), time.Now().Add(-time.Second))
	defer cancel()
	err := commandPreparationError(ctx, 180*time.Second, "dependency preparation", ctx.Err())
	if !errors.Is(err, contracts.ErrCommandPreparationTimeout) {
		t.Fatalf("preparation deadline returned %v", err)
	}
	if !strings.Contains(err.Error(), "dependency preparation") {
		t.Fatalf("preparation deadline lost its phase: %v", err)
	}
}
