package integration_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	sandboxapi "kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
)

func TestPreflightMergeIntoHostDetectsConflictWithUncommittedHostEdit(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "a.txt", "one\ntwo\nthree\n")
	base := repositoryfixture.Git(t, host, "rev-parse", "HEAD")
	repositoryfixture.CommitOnBranch(t, host, "whx/candidate", base, "a.txt", "one\nCANDIDATE\nthree\n")
	repositoryfixture.Git(t, host, "checkout", "-q", base)
	repositoryfixture.Git(t, host, "checkout", "-q", "-B", "main", base)
	// The operator is mid-edit on the same region, uncommitted. Preflighting
	// against bare HEAD would call this clean; the real merge would not be.
	if err := os.WriteFile(filepath.Join(host, "a.txt"), []byte("one\nOPERATOR-WIP\nthree\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	headBefore := repositoryfixture.Git(t, host, "rev-parse", "HEAD")
	statusBefore := repositoryfixture.Git(t, host, "status", "--porcelain")

	conflict, err := sandboxapi.PreflightMergeIntoHost(context.Background(), host, "whx/candidate")
	if err != nil {
		t.Fatalf("preflight into host: %v", err)
	}
	if conflict == nil {
		t.Fatal("expected the operator's uncommitted edit to be seen as a conflict")
	}
	if len(conflict.Paths) != 1 || conflict.Paths[0] != "a.txt" {
		t.Fatalf("expected a.txt, got %v", conflict.Paths)
	}
	if after := repositoryfixture.Git(t, host, "rev-parse", "HEAD"); after != headBefore {
		t.Fatalf("preflight moved HEAD: %s -> %s", headBefore, after)
	}
	if after := repositoryfixture.Git(t, host, "status", "--porcelain"); after != statusBefore {
		t.Fatalf("preflight changed the working tree: %q -> %q", statusBefore, after)
	}
}

func TestPreflightMergeIntoHostAllowsCleanMerge(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "a.txt", "one\ntwo\nthree\n")
	base := repositoryfixture.Git(t, host, "rev-parse", "HEAD")
	repositoryfixture.CommitOnBranch(t, host, "whx/candidate", base, "b.txt", "unrelated\n")
	repositoryfixture.Git(t, host, "checkout", "-q", "-B", "main", base)

	conflict, err := sandboxapi.PreflightMergeIntoHost(context.Background(), host, "whx/candidate")
	if err != nil {
		t.Fatalf("preflight into host: %v", err)
	}
	if conflict != nil {
		t.Fatalf("expected a clean preflight, got %v", conflict.Paths)
	}
}
