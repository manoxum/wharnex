package integration_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	sandboxapi "kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
	"kernl.local/harness/backend/internal/sandbox/repositoryhistory"
)

func TestRevertHostMergeRestoresExactPreMergeState(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "hello.txt", "before\n")
	sandbox := repositoryfixture.Clone(t, host)
	if err := os.WriteFile(filepath.Join(sandbox, "hello.txt"), []byte("after\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := sandboxapi.CommitVerifiedPatch(context.Background(), sandbox, "whx/req-4", "fix: update hello.txt", []string{"hello.txt"}); err != nil {
		t.Fatal(err)
	}
	if err := sandboxapi.PushBranchToHost(context.Background(), sandbox, host, "whx/req-4"); err != nil {
		t.Fatal(err)
	}
	merge, err := sandboxapi.MergeBranchOnHost(context.Background(), host, "whx/req-4")
	if err != nil {
		t.Fatal(err)
	}
	preMergeSHA := merge.PreMergeSHA
	// Simulate a post-merge verification failure on host: revert.
	if _, err := sandboxapi.RevertHostMerge(context.Background(), host, preMergeSHA); err != nil {
		t.Fatal(err)
	}
	head, err := repositoryhistory.CurrentHeadSHA(context.Background(), host)
	if err != nil {
		t.Fatal(err)
	}
	if head != preMergeSHA {
		t.Fatalf("expected HEAD to be restored to %q, got %q", preMergeSHA, head)
	}
	data, err := os.ReadFile(filepath.Join(host, "hello.txt"))
	if err != nil || string(data) != "before\n" {
		t.Fatalf("expected the pre-merge content to be restored, got %q err=%v", data, err)
	}
}

// A commit a person made on the branch after the integration merged is not the
// integration's to discard: a failed integration's revert keeps it.
func TestRevertHostMergeKeepsACommitMadeAfterTheIntegration(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "hello.txt", "before\n")
	sandbox := repositoryfixture.Clone(t, host)
	if err := os.WriteFile(filepath.Join(sandbox, "hello.txt"), []byte("after\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := sandboxapi.CommitVerifiedPatch(context.Background(), sandbox, "whx/req-5", "fix: update hello.txt", []string{"hello.txt"}); err != nil {
		t.Fatal(err)
	}
	if err := sandboxapi.PushBranchToHost(context.Background(), sandbox, host, "whx/req-5"); err != nil {
		t.Fatal(err)
	}
	merge, err := sandboxapi.MergeBranchOnHost(context.Background(), host, "whx/req-5")
	if err != nil {
		t.Fatal(err)
	}
	tip, err := repositoryhistory.CurrentHeadSHA(context.Background(), host)
	if err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Write(t, host, "notes.txt", "a person's work\n")
	repositoryfixture.Git(t, host, "add", "notes.txt")
	repositoryfixture.Git(t, host, "-c", "user.name=Person", "-c", "user.email=p@example.invalid", "commit", "-qm", "docs: a person's commit")
	if _, err := sandboxapi.RevertHostMergeKeepingLater(context.Background(), host, merge.PreMergeSHA, tip); err != nil {
		t.Fatal(err)
	}
	if data, err := os.ReadFile(filepath.Join(host, "hello.txt")); err != nil || string(data) != "before\n" {
		t.Fatalf("the integration must be undone, got %q err=%v", data, err)
	}
	if data, err := os.ReadFile(filepath.Join(host, "notes.txt")); err != nil || string(data) != "a person's work\n" {
		t.Fatalf("the later commit must be kept, got %q err=%v", data, err)
	}
	if parent := repositoryfixture.Git(t, host, "rev-parse", "HEAD^"); parent != merge.PreMergeSHA {
		t.Fatalf("the kept commit must sit on the restored base, parent=%s want %s", parent, merge.PreMergeSHA)
	}
	if subject := repositoryfixture.Git(t, host, "log", "-1", "--format=%s"); subject != "docs: a person's commit" {
		t.Fatalf("HEAD subject=%q", subject)
	}
}
