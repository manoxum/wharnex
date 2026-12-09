package integration_test

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
	"kernl.local/harness/backend/internal/sandbox/requestsnapshot"
)

// A linked worktree's `.git` is a file, so creating the temporary index at
// <root>/.git failed with "not a directory" — silently disabling request-base
// rooting and the merge preflight on that whole class of repository.
func TestCaptureWorkingTreeCommitWorksInALinkedWorktree(t *testing.T) {
	repositoryfixture.Require(t)
	main := repositoryfixture.New(t, "hello.txt", "before\n")
	linked := filepath.Join(t.TempDir(), "linked")
	repositoryfixture.Git(t, main, "worktree", "add", "-q", linked, "-b", "feature")
	if err := os.WriteFile(filepath.Join(linked, "hello.txt"), []byte("operator edit\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	commit, err := requestsnapshot.CaptureWorkingTreeCommit(context.Background(), linked, "Wharnex request base")
	if err != nil {
		t.Fatalf("request-base capture must work in a linked worktree: %v", err)
	}
	if commit == "" {
		t.Fatal("expected a real commit object")
	}
	if body := repositoryfixture.Git(t, linked, "show", commit+":hello.txt"); body != "operator edit" {
		t.Fatalf("the base must record the tree the model was shown, got %q", body)
	}
	if status := repositoryfixture.Git(t, linked, "status", "--porcelain"); !strings.Contains(status, "hello.txt") {
		t.Fatalf("capture must not disturb the operator's worktree, got %q", status)
	}
}

// The base tree must hold an embedded repository's files as absent rather than
// as an unresolvable gitlink, or a sandbox checked out at that base finds an
// empty directory where the model was shown content.
func TestCaptureWorkingTreeCommitExcludesEmbeddedRepositories(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "hello.txt", "before\n")
	nested := filepath.Join(host, "scratch")
	if err := os.MkdirAll(nested, 0o755); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, nested, "init", "-q")
	if err := os.WriteFile(filepath.Join(nested, "n.txt"), []byte("n\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, nested, "add", "-A")
	repositoryfixture.Git(t, nested, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "nested")

	commit, err := requestsnapshot.CaptureWorkingTreeCommit(context.Background(), host, "Wharnex request base")
	if err != nil {
		t.Fatal(err)
	}
	if tree := repositoryfixture.Git(t, host, "ls-tree", "-r", commit); strings.Contains(tree, "160000") {
		t.Fatalf("the request base must never record an embedded repository as a gitlink:\n%s", tree)
	}
}
