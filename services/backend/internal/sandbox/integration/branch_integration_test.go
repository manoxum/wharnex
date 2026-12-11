package integration_test

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	sandboxapi "kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
	"kernl.local/harness/backend/internal/sandbox/repositoryhistory"
)

func TestPushAndMergeIntegratesCleanlyWithoutTouchingAnyRemote(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "hello.txt", "before\n")
	sandbox := repositoryfixture.Clone(t, host)
	if err := os.WriteFile(filepath.Join(sandbox, "hello.txt"), []byte("after\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := sandboxapi.CommitVerifiedPatch(context.Background(), sandbox, "whx/req-2", "fix: update hello.txt", []string{"hello.txt"}); err != nil {
		t.Fatal(err)
	}
	remotes := repositoryfixture.Git(t, sandbox, "remote")
	if strings.TrimSpace(remotes) != "origin" {
		t.Fatalf("expected only the clone's own local 'origin' remote, got %q", remotes)
	}

	if err := sandboxapi.PushBranchToHost(context.Background(), sandbox, host, "whx/req-2"); err != nil {
		t.Fatal(err)
	}
	merge, err := sandboxapi.MergeBranchOnHost(context.Background(), host, "whx/req-2")
	if err != nil {
		t.Fatal(err)
	}
	if merge.PreMergeSHA == "" {
		t.Fatal("expected a non-empty pre-merge sha")
	}
	data, err := os.ReadFile(filepath.Join(host, "hello.txt"))
	if err != nil || string(data) != "after\n" {
		t.Fatalf("expected the host working tree to contain the merged change, got %q err=%v", data, err)
	}
	head, err := repositoryhistory.CurrentHeadSHA(context.Background(), host)
	if err != nil {
		t.Fatal(err)
	}
	if head == merge.PreMergeSHA {
		t.Fatal("expected HEAD to advance past the pre-merge commit")
	}

	if err := sandboxapi.DeleteHostBranch(context.Background(), host, "whx/req-2"); err != nil {
		t.Fatal(err)
	}
	branches := repositoryfixture.Git(t, host, "branch", "--list", "whx/req-2")
	if branches != "" {
		t.Fatalf("expected the integration branch to be deleted, got %q", branches)
	}
	// The merge commit itself must survive branch deletion.
	data, err = os.ReadFile(filepath.Join(host, "hello.txt"))
	if err != nil || string(data) != "after\n" {
		t.Fatalf("expected the merged change to persist after branch cleanup, got %q err=%v", data, err)
	}
}

func TestMergeConflictLeavesHostUntouchedAndReportsStructuredPaths(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "hello.txt", "before\n")
	sandbox := repositoryfixture.Clone(t, host)
	if err := os.WriteFile(filepath.Join(sandbox, "hello.txt"), []byte("sandbox-version\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := sandboxapi.CommitVerifiedPatch(context.Background(), sandbox, "whx/req-3", "fix: sandbox edit", []string{"hello.txt"}); err != nil {
		t.Fatal(err)
	}
	if err := sandboxapi.PushBranchToHost(context.Background(), sandbox, host, "whx/req-3"); err != nil {
		t.Fatal(err)
	}
	// Simulate a peer edit landing on host after the sandbox branched off:
	// same line, different content — a genuine, unresolvable conflict.
	if err := os.WriteFile(filepath.Join(host, "hello.txt"), []byte("host-version\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, host, "add", "hello.txt")
	repositoryfixture.Git(t, host, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "peer edit")
	hostHeadBeforeMerge, err := repositoryhistory.CurrentHeadSHA(context.Background(), host)
	if err != nil {
		t.Fatal(err)
	}

	_, err = sandboxapi.MergeBranchOnHost(context.Background(), host, "whx/req-3")
	var conflict *sandboxapi.MergeConflictError
	if err == nil {
		t.Fatal("expected a merge conflict")
	}
	if !errors.As(err, &conflict) {
		t.Fatalf("expected *MergeConflictError, got %v", err)
	}
	if len(conflict.Paths) != 1 || conflict.Paths[0] != "hello.txt" {
		t.Fatalf("expected the conflicting path to be reported, got %v", conflict.Paths)
	}
	// The host must be left exactly as it was: no merge in progress, no
	// content change, HEAD unchanged.
	status := repositoryfixture.Git(t, host, "status", "--porcelain")
	if status != "" {
		t.Fatalf("expected a clean host working tree after aborted merge, got %q", status)
	}
	head, err := repositoryhistory.CurrentHeadSHA(context.Background(), host)
	if err != nil {
		t.Fatal(err)
	}
	if head != hostHeadBeforeMerge {
		t.Fatalf("expected HEAD to be unchanged after aborted merge, got %q want %q", head, hostHeadBeforeMerge)
	}
	data, err := os.ReadFile(filepath.Join(host, "hello.txt"))
	if err != nil || string(data) != "host-version\n" {
		t.Fatalf("expected the host's own content to survive untouched, got %q err=%v", data, err)
	}

	// The conflict must carry enough for a BASE/CURRENT/RESULT capsule
	// without any further merge attempt or working-tree checkout.
	if conflict.Branch != "whx/req-3" || conflict.HostSHA != hostHeadBeforeMerge || conflict.MergeBaseSHA == "" {
		t.Fatalf("incomplete conflict metadata: %#v", conflict)
	}
	base, baseExists, err := repositoryhistory.ReadFileAtRef(context.Background(), host, conflict.MergeBaseSHA, "hello.txt")
	if err != nil || !baseExists || base != "before\n" {
		t.Fatalf("expected the merge-base content to read back as the common ancestor, got %q exists=%v err=%v", base, baseExists, err)
	}
	current, currentExists, err := repositoryhistory.ReadFileAtRef(context.Background(), host, conflict.HostSHA, "hello.txt")
	if err != nil || !currentExists || current != "host-version\n" {
		t.Fatalf("expected the host's ref content, got %q exists=%v err=%v", current, currentExists, err)
	}
	result, resultExists, err := repositoryhistory.ReadFileAtRef(context.Background(), host, conflict.Branch, "hello.txt")
	if err != nil || !resultExists || result != "sandbox-version\n" {
		t.Fatalf("expected the candidate branch's content, got %q exists=%v err=%v", result, resultExists, err)
	}
	if _, exists, err := repositoryhistory.ReadFileAtRef(context.Background(), host, conflict.HostSHA, "does-not-exist.txt"); err != nil || exists {
		t.Fatalf("expected a missing path to read back as not-exists, got exists=%v err=%v", exists, err)
	}
}
