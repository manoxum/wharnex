package commitstats_test

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	"kernl.local/harness/backend/internal/hostrepo"
	"kernl.local/harness/backend/internal/hostrepo/commitstats"
)

func gitIn(t *testing.T, dir string, args ...string) {
	t.Helper()
	base := []string{"-C", dir, "-c", "user.name=T", "-c", "user.email=t@example.invalid", "-c", "commit.gpgSign=false"}
	if out, err := exec.Command("git", append(base, args...)...).CombinedOutput(); err != nil {
		t.Fatalf("git %v: %v: %s", args, err, out)
	}
}

// The history listing no longer asks Git for --numstat; the sizes must still
// match what the diff reports, on first read and when served from the cache.
func TestLogReportsCommitSizesFromTheStatCache(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
	commitstats.Reset()
	root := t.TempDir()
	gitIn(t, root, "init", "-q", "-b", "main")
	if err := os.WriteFile(filepath.Join(root, "a.txt"), []byte("one\ntwo\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	gitIn(t, root, "add", "-A")
	gitIn(t, root, "commit", "-qm", "feat: add a")
	if err := os.WriteFile(filepath.Join(root, "a.txt"), []byte("one\nthree\nfour\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	gitIn(t, root, "commit", "-qam", "fix: edit a")
	for round := 0; round < 2; round++ {
		commits, err := hostrepo.Log(context.Background(), root, 10)
		if err != nil || len(commits) != 2 {
			t.Fatalf("round %d: commits=%d err=%v", round, len(commits), err)
		}
		if c := commits[0]; c.FilesChanged != 1 || c.Additions != 2 || c.Deletions != 1 {
			t.Fatalf("round %d: edit commit stats = %+v", round, c)
		}
		if c := commits[1]; c.FilesChanged != 1 || c.Additions != 2 || c.Deletions != 0 {
			t.Fatalf("round %d: root commit stats = %+v", round, c)
		}
	}
}
