package workspacecopy

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestCopyProjectExcludesSecrets(t *testing.T) {
	root := t.TempDir()
	_ = os.WriteFile(filepath.Join(root, "main.txt"), []byte("ok"), 0o600)
	_ = os.WriteFile(filepath.Join(root, ".env"), []byte("secret"), 0o600)
	ws, err := Copy(root)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(ws.Path)
	if _, err := os.Stat(filepath.Join(ws.Path, "main.txt")); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(ws.Path, ".env")); !os.IsNotExist(err) {
		t.Fatal(".env should not be copied")
	}
}

func TestCopyProjectCreatesTrackedGitBaseline(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "hello.txt"), []byte("before\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	ws, err := Copy(root)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(ws.Path)
	if _, err := os.Stat(filepath.Join(ws.Path, ".git")); err != nil {
		t.Fatalf("sandbox .git missing: %v", err)
	}
	if err := os.WriteFile(filepath.Join(ws.Path, "hello.txt"), []byte("after\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command("git", "-C", ws.Path, "diff", "--check")
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("git diff --check should work in sandbox: %v: %s", err, output)
	}
	cmd = exec.Command("git", "-C", ws.Path, "diff", "--", "hello.txt")
	output, err := cmd.Output()
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(output), "-before") || !strings.Contains(string(output), "+after") {
		t.Fatalf("sandbox baseline did not track copied files: %s", output)
	}
}

func TestCopyProjectDoesNotTreatAncestorRepositoryAsSourceRepository(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	outer := t.TempDir()
	if output, err := exec.Command("git", "-C", outer, "init", "-q").CombinedOutput(); err != nil {
		t.Fatalf("initialize ancestor repository: %v: %s", err, output)
	}
	root := filepath.Join(outer, ".harness", "bridge", "tmp", "wharness-task-base-test")
	if err := os.MkdirAll(root, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "base.txt"), []byte("immutable base\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	ws, err := Copy(root)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(ws.Path)
	if data, err := os.ReadFile(filepath.Join(ws.Path, "base.txt")); err != nil || string(data) != "immutable base\n" {
		t.Fatalf("copied immutable base missing: data=%q err=%v", data, err)
	}
	if _, err := os.Stat(filepath.Join(ws.Path, ".git")); err != nil {
		t.Fatalf("copied base did not receive an isolated Git baseline: %v", err)
	}
}

func TestHydrateMissingProjectFilesPreservesHistoricalFilesAndAddsDependencies(t *testing.T) {
	source := t.TempDir()
	target := t.TempDir()
	if err := os.WriteFile(filepath.Join(source, "changed.go"), []byte("current\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(source, "dependency.go"), []byte("dependency\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(source, ".env"), []byte("secret\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(target, "changed.go"), []byte("historical\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	if err := HydrateMissingProjectFiles(target, source); err != nil {
		t.Fatal(err)
	}
	if data, err := os.ReadFile(filepath.Join(target, "changed.go")); err != nil || string(data) != "historical\n" {
		t.Fatalf("historical file was replaced: data=%q err=%v", data, err)
	}
	if data, err := os.ReadFile(filepath.Join(target, "dependency.go")); err != nil || string(data) != "dependency\n" {
		t.Fatalf("missing dependency was not hydrated: data=%q err=%v", data, err)
	}
	if _, err := os.Stat(filepath.Join(target, ".env")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("secret path was hydrated into request base: %v", err)
	}
}

func TestCopyProjectPreservesRepositoryHistoryWithoutSourceHooks(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	root := t.TempDir()
	git := func(args ...string) {
		t.Helper()
		argv := append([]string{"-C", root}, args...)
		cmd := exec.Command("git", argv...)
		cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
		if output, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("git %v: %v: %s", args, err, output)
		}
	}
	git("init", "-q")
	if err := os.WriteFile(filepath.Join(root, "history.txt"), []byte("one\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	git("add", "history.txt")
	git("-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "first")
	if err := os.WriteFile(filepath.Join(root, "history.txt"), []byte("two\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	git("add", "history.txt")
	git("-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "second")
	if err := os.MkdirAll(filepath.Join(root, ".git", "hooks"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, ".git", "hooks", "pre-commit"), []byte("#!/bin/sh\nexit 77\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "history.txt"), []byte("working-copy\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	ws, err := Copy(root)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(ws.Path)
	count, err := exec.Command("git", "-C", ws.Path, "rev-list", "--count", "HEAD").Output()
	if err != nil || strings.TrimSpace(string(count)) != "2" {
		t.Fatalf("expected source history in sandbox, count=%q err=%v", count, err)
	}
	status, err := exec.Command("git", "-C", ws.Path, "status", "--short", "--", "history.txt").Output()
	if err != nil || !strings.Contains(string(status), "M history.txt") {
		t.Fatalf("expected dirty source worktree overlay, status=%q err=%v", status, err)
	}
	if _, err := os.Stat(filepath.Join(ws.Path, ".git", "hooks", "pre-commit")); !os.IsNotExist(err) {
		t.Fatalf("source hook must not be copied into Protected sandbox")
	}
}
