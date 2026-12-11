package integration_test

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/hostrepo"
	sandboxapi "kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
)

// End-to-end regression for the reported failure: an operator with uncommitted
// work inside a submodule could not apply anything, because the pre-merge
// snapshot's commit failed with "no changes added to commit" and aborted the
// merge. The condition was self-perpetuating, since no Wharnex operation ever
// cleaned a submodule worktree.
func TestMergeBranchOnHostSucceedsWithADirtySubmodule(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "mod/app")
	sandbox := repositoryfixture.Clone(t, host)
	if err := os.WriteFile(filepath.Join(sandbox, "hello.txt"), []byte("after\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := sandboxapi.CommitVerifiedPatch(context.Background(), sandbox, "whx/req-sub", "feat: update hello.txt", []string{"hello.txt"}); err != nil {
		t.Fatal(err)
	}
	if err := sandboxapi.PushBranchToHost(context.Background(), sandbox, host, "whx/req-sub"); err != nil {
		t.Fatal(err)
	}
	// The operator's own uncommitted work, living where no superproject commit
	// can reach it.
	if err := os.WriteFile(filepath.Join(host, "mod", "app", "lib.txt"), []byte("v1\noperator work\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	merge, err := sandboxapi.MergeBranchOnHost(context.Background(), host, "whx/req-sub")
	if err != nil {
		t.Fatalf("a dirty submodule must not block host integration: %v", err)
	}
	if !slices.Contains(merge.Preservation.DirtySubmodules, "mod/app") {
		t.Fatalf("the uncapturable submodule must be reported, got %+v", merge.Preservation)
	}
	data, err := os.ReadFile(filepath.Join(host, "hello.txt"))
	if err != nil || string(data) != "after\n" {
		t.Fatalf("expected the merged change on host, got %q err=%v", data, err)
	}
	operatorWork, err := os.ReadFile(filepath.Join(host, "mod", "app", "lib.txt"))
	if err != nil || !strings.Contains(string(operatorWork), "operator work") {
		t.Fatalf("the operator's submodule work must be untouched, got %q err=%v", operatorWork, err)
	}
}

// A change that moves a dirty submodule's recorded commit is refused rather
// than merged over the operator's in-progress work.
func TestMergeBranchOnHostRefusesToMoveADirtySubmodulePointer(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "mod/app")
	sub := filepath.Join(host, "mod", "app")
	if err := os.WriteFile(filepath.Join(sub, "lib.txt"), []byte("v2\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, sub, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qam", "v2")
	repositoryfixture.Git(t, host, "checkout", "-q", "-b", "whx/req-bump")
	repositoryfixture.Git(t, host, "add", "-A")
	repositoryfixture.Git(t, host, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "feat: bump submodule")
	repositoryfixture.Git(t, host, "checkout", "-q", "-")
	repositoryfixture.Git(t, host, "submodule", "update", "--no-fetch", "--checkout", "--", "mod/app")
	if err := os.WriteFile(filepath.Join(sub, "lib.txt"), []byte("v1\noperator work\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	headBefore := repositoryfixture.Git(t, host, "rev-parse", "HEAD")

	_, err := sandboxapi.MergeBranchOnHost(context.Background(), host, "whx/req-bump")
	var blocked *hostrepo.BlockedError
	if !errors.As(err, &blocked) {
		t.Fatalf("expected a *hostrepo.BlockedError, got %v", err)
	}
	if blocked.Reason != hostrepo.BlockedDirtySubmoduleGitlink {
		t.Fatalf("unexpected refusal reason %q", blocked.Reason)
	}
	if head := repositoryfixture.Git(t, host, "rev-parse", "HEAD"); head != headBefore {
		t.Fatal("a refused integration must not move the host's HEAD")
	}
	work, err := os.ReadFile(filepath.Join(sub, "lib.txt"))
	if err != nil || !strings.Contains(string(work), "operator work") {
		t.Fatalf("the operator's submodule work must survive the refusal, got %q err=%v", work, err)
	}
}

// A merge that legitimately moves a clean submodule's pointer must leave the
// submodule checked out at the commit the superproject now records; Git alone
// leaves it stale, which fails post-merge verification and permanently dirties
// the host.
func TestMergeBranchOnHostRealignsACleanSubmodule(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "mod/app")
	sub := filepath.Join(host, "mod", "app")
	if err := os.WriteFile(filepath.Join(sub, "lib.txt"), []byte("v2\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, sub, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qam", "v2")
	expected := repositoryfixture.Git(t, sub, "rev-parse", "HEAD")
	repositoryfixture.Git(t, host, "checkout", "-q", "-b", "whx/req-bump")
	repositoryfixture.Git(t, host, "add", "-A")
	repositoryfixture.Git(t, host, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "feat: bump submodule")
	repositoryfixture.Git(t, host, "checkout", "-q", "-")
	repositoryfixture.Git(t, host, "submodule", "update", "--no-fetch", "--checkout", "--", "mod/app")

	merge, err := sandboxapi.MergeBranchOnHost(context.Background(), host, "whx/req-bump")
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Contains(merge.SubmoduleSync.Updated, "mod/app") {
		t.Fatalf("expected mod/app realigned by the merge, got %+v", merge.SubmoduleSync)
	}
	if actual := repositoryfixture.Git(t, sub, "rev-parse", "HEAD"); actual != expected {
		t.Fatalf("expected the submodule at %s, got %s", expected, actual)
	}
	if status := repositoryfixture.Git(t, host, "status", "--porcelain"); status != "" {
		t.Fatalf("expected a clean host after integration, got %q", status)
	}

	sync, err := sandboxapi.RevertHostMerge(context.Background(), host, merge.PreMergeSHA)
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Contains(sync.Updated, "mod/app") {
		t.Fatalf("expected the revert to realign mod/app, got %+v", sync)
	}
	if status := repositoryfixture.Git(t, host, "status", "--porcelain"); status != "" {
		t.Fatalf("expected a clean host after revert, got %q", status)
	}
}

// The snapshot may itself commit a gitlink the operator moved. Realigning
// against the pre-snapshot reading would then check that submodule out to
// where it already is, detaching a branch the operator deliberately put it on.
// Only pointers the merge itself moves may be realigned.
func TestMergeBranchOnHostLeavesAnOperatorMovedSubmoduleOnItsBranch(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "mod/app")
	sub := filepath.Join(host, "mod", "app")
	// The change being integrated touches only the superproject.
	sandbox := repositoryfixture.Clone(t, host)
	if err := os.WriteFile(filepath.Join(sandbox, "hello.txt"), []byte("after\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := sandboxapi.CommitVerifiedPatch(context.Background(), sandbox, "whx/req-plain", "feat: update hello.txt", []string{"hello.txt"}); err != nil {
		t.Fatal(err)
	}
	if err := sandboxapi.PushBranchToHost(context.Background(), sandbox, host, "whx/req-plain"); err != nil {
		t.Fatal(err)
	}
	// The operator moved their submodule forward, on a branch, uncommitted in
	// the superproject.
	repositoryfixture.Git(t, sub, "checkout", "-q", "-b", "operator-work")
	if err := os.WriteFile(filepath.Join(sub, "lib.txt"), []byte("v2\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, sub, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qam", "operator work")

	merge, err := sandboxapi.MergeBranchOnHost(context.Background(), host, "whx/req-plain")
	if err != nil {
		t.Fatal(err)
	}
	if slices.Contains(merge.SubmoduleSync.Updated, "mod/app") {
		t.Fatalf("the merge did not move this pointer; it must not be realigned: %+v", merge.SubmoduleSync)
	}
	if branch := repositoryfixture.Git(t, sub, "rev-parse", "--abbrev-ref", "HEAD"); branch != "operator-work" {
		t.Fatalf("the operator's submodule branch must survive integration, got %q", branch)
	}
}
