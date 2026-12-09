package integration_test

import (
	"context"
	"testing"

	sandboxapi "kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
)

func TestPreflightMergeReportsCleanDisjointChange(t *testing.T) {
	repositoryfixture.Require(t)
	repo := repositoryfixture.New(t, "a.txt", "one\ntwo\nthree\n")
	base := repositoryfixture.Git(t, repo, "rev-parse", "HEAD")
	repositoryfixture.CommitOnBranch(t, repo, "peer", base, "a.txt", "one\nPEER\nthree\n")
	repositoryfixture.CommitOnBranch(t, repo, "candidate", base, "b.txt", "unrelated\n")

	result, err := sandboxapi.PreflightMerge(context.Background(), repo, "peer", "candidate")
	if err != nil {
		t.Fatalf("preflight: %v", err)
	}
	if !result.Supported {
		t.Skip("git build does not support merge-tree --write-tree")
	}
	if !result.Clean {
		t.Fatalf("expected a clean preflight, got conflicts on %v", result.ConflictPaths)
	}
}

// Two edits to the same region of the same file — the CHANGELOG.md shape that
// every concurrent request reproduces — is the case a merge genuinely cannot
// resolve, and the one that must be reported with its exact paths.
func TestPreflightMergeNamesConflictingPaths(t *testing.T) {
	repositoryfixture.Require(t)
	repo := repositoryfixture.New(t, "CHANGELOG.md", "# Changelog\n\n## old\n")
	base := repositoryfixture.Git(t, repo, "rev-parse", "HEAD")
	repositoryfixture.CommitOnBranch(t, repo, "peer", base, "CHANGELOG.md", "# Changelog\n\n## PEER\n\n## old\n")
	repositoryfixture.CommitOnBranch(t, repo, "candidate", base, "CHANGELOG.md", "# Changelog\n\n## OURS\n\n## old\n")

	result, err := sandboxapi.PreflightMerge(context.Background(), repo, "peer", "candidate")
	if err != nil {
		t.Fatalf("preflight: %v", err)
	}
	if !result.Supported {
		t.Skip("git build does not support merge-tree --write-tree")
	}
	if result.Clean {
		t.Fatal("expected a conflicting preflight")
	}
	if len(result.ConflictPaths) != 1 || result.ConflictPaths[0] != "CHANGELOG.md" {
		t.Fatalf("expected CHANGELOG.md to be named, got %v", result.ConflictPaths)
	}
}

// The preflight must never mutate the repository it inspects: it is allowed to
// run while other work is in flight precisely because it touches nothing.
func TestPreflightMergeLeavesRepositoryUntouched(t *testing.T) {
	repositoryfixture.Require(t)
	repo := repositoryfixture.New(t, "a.txt", "one\n")
	base := repositoryfixture.Git(t, repo, "rev-parse", "HEAD")
	repositoryfixture.CommitOnBranch(t, repo, "peer", base, "a.txt", "peer\n")
	repositoryfixture.CommitOnBranch(t, repo, "candidate", base, "a.txt", "ours\n")
	repositoryfixture.Git(t, repo, "checkout", "-q", "peer")

	headBefore := repositoryfixture.Git(t, repo, "rev-parse", "HEAD")
	statusBefore := repositoryfixture.Git(t, repo, "status", "--porcelain")
	refsBefore := repositoryfixture.Git(t, repo, "show-ref")

	if _, err := sandboxapi.PreflightMerge(context.Background(), repo, "peer", "candidate"); err != nil {
		t.Fatalf("preflight: %v", err)
	}
	if after := repositoryfixture.Git(t, repo, "rev-parse", "HEAD"); after != headBefore {
		t.Fatalf("HEAD moved: %s -> %s", headBefore, after)
	}
	if after := repositoryfixture.Git(t, repo, "status", "--porcelain"); after != statusBefore {
		t.Fatalf("working tree changed: %q -> %q", statusBefore, after)
	}
	if after := repositoryfixture.Git(t, repo, "show-ref"); after != refsBefore {
		t.Fatalf("refs changed:\n%s\n---\n%s", refsBefore, after)
	}
}

func TestPreflightMergeRequiresBothCommits(t *testing.T) {
	repositoryfixture.Require(t)
	repo := repositoryfixture.New(t, "a.txt", "one\n")
	if _, err := sandboxapi.PreflightMerge(context.Background(), repo, "", "HEAD"); err == nil {
		t.Fatal("expected an error when a commit is missing")
	}
}
