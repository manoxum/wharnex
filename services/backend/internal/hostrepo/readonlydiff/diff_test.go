package readonlydiff_test

import (
	"context"
	"kernl.local/harness/backend/internal/hostrepo"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestExactDiffNeverExecutesRepositoryConfiguredHelpers(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git unavailable")
	}
	root := t.TempDir()
	git := func(args ...string) string {
		t.Helper()
		cmd := exec.Command("git", append([]string{"-C", root}, args...)...)
		body, err := cmd.CombinedOutput()
		if err != nil {
			t.Fatalf("git: %v %s", err, body)
		}
		return strings.TrimSpace(string(body))
	}
	git("init")
	git("config", "user.name", "Test")
	git("config", "user.email", "test@example.invalid")
	file := filepath.Join(root, "file.txt")
	if err := os.WriteFile(file, []byte("before\n"), 0600); err != nil {
		t.Fatal(err)
	}
	git("add", "file.txt")
	git("commit", "-m", "before")
	before := git("rev-parse", "HEAD")
	if err := os.WriteFile(file, []byte("after\n"), 0600); err != nil {
		t.Fatal(err)
	}
	git("add", "file.txt")
	git("commit", "-m", "after")
	after := git("rev-parse", "HEAD")
	helper := filepath.Join(root, "helper.sh")
	marker := filepath.Join(root, "ran-helper")
	if err := os.WriteFile(helper, []byte("#!/bin/sh\ntouch '"+marker+"'\nprintf 'wrong diff'\n"), 0700); err != nil {
		t.Fatal(err)
	}
	git("config", "diff.external", helper)
	git("config", "diff.probe.textconv", helper)
	if err := os.WriteFile(filepath.Join(root, ".gitattributes"), []byte("*.txt diff=probe\n"), 0600); err != nil {
		t.Fatal(err)
	}
	diff, truncated, err := hostrepo.DiffBetween(context.Background(), root, before, after, 4096)
	if err != nil || truncated || !strings.Contains(diff, "-before") || !strings.Contains(diff, "+after") {
		t.Fatalf("wrong exact diff: %q %t %v", diff, truncated, err)
	}
	if err := os.WriteFile(file, []byte("pending\n"), 0600); err != nil {
		t.Fatal(err)
	}
	diff, truncated, err = hostrepo.WorktreeDiff(context.Background(), root, []string{"file.txt"}, 4096)
	if err != nil || truncated || !strings.Contains(diff, "-after") || !strings.Contains(diff, "+pending") {
		t.Fatalf("wrong pending diff: %q %t %v", diff, truncated, err)
	}
	if _, err := os.Stat(marker); !os.IsNotExist(err) {
		t.Fatal("Git diff executed a repository helper")
	}
}
