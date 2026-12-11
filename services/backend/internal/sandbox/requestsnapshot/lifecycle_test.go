package requestsnapshot_test

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
	"kernl.local/harness/backend/internal/sandbox/repositoryhistory"
	"kernl.local/harness/backend/internal/sandbox/requestsnapshot"
)

// TestCommitBaseRootedPatchToleratesNoopAfterVerification covers the
// base-rooted commit path — the normal path for every new request — with the
// same verified no-op sandbox.CommitVerifiedPatch already tolerates.
//
// The two were separate copies of one step, and the copy fixed first was the
// one this path does not use, so a focused conflict-resolution round whose
// resolution the base already carried kept failing with Git's own "nothing to
// commit, working tree clean" and reproduced identically on every retry: the
// resolver had nothing further it could legitimately change, so no round could
// ever succeed.
func TestCommitBaseRootedPatchToleratesNoopAfterVerification(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "TODO.md", "- already resolved\n")
	ctx := context.Background()
	base, err := requestsnapshot.CaptureRequestBase(ctx, host, "req_noop")
	if err != nil {
		t.Fatalf("capture request base: %v", err)
	}
	workspace := repositoryfixture.Clone(t, host)
	if err := requestsnapshot.FetchRefFromHost(ctx, workspace, host, requestsnapshot.RequestBaseRef("req_noop")); err != nil {
		t.Fatalf("fetch request base: %v", err)
	}
	if err := requestsnapshot.CheckoutRequestBase(ctx, workspace, "whx/req_noop", base); err != nil {
		t.Fatalf("checkout request base: %v", err)
	}
	before := repositoryfixture.Git(t, workspace, "rev-parse", "HEAD")
	// The resolution reproduces exactly what the base already holds.
	sha, err := sandbox.CommitBaseRootedPatch(ctx, workspace, "fix: reconcile TODO.md", []string{"TODO.md"})
	if err != nil {
		t.Fatalf("expected a verified no-op to be tolerated, got error: %v", err)
	}
	if sha == "" || sha == before {
		t.Fatalf("expected a distinct traceable commit, before=%s after=%s", before, sha)
	}
	if changed := repositoryfixture.Git(t, workspace, "diff", "--name-only", before, sha); changed != "" {
		t.Fatalf("the tolerated no-op commit must stay content-empty, got %q", changed)
	}
}

func TestDeleteRequestBaseRefReleasesAnchor(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "a.txt", "x\n")
	ctx := context.Background()
	if _, err := requestsnapshot.CaptureRequestBase(ctx, host, "req_gone"); err != nil {
		t.Fatalf("capture request base: %v", err)
	}
	if err := requestsnapshot.DeleteRequestBaseRef(ctx, host, "req_gone"); err != nil {
		t.Fatalf("delete request base ref: %v", err)
	}
	if refs := repositoryfixture.Git(t, host, "show-ref"); strings.Contains(refs, "req_gone") {
		t.Fatalf("base ref still anchored: %s", refs)
	}
}

func TestCaptureRequestBaseExcludesManagedKnowledgeWorkingTreeDrift(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "visible.txt", "committed\n")
	managed := filepath.Join(host, ".wharnex", "knowledge")
	if err := os.MkdirAll(managed, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(managed, "topic.md"), []byte("committed knowledge\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, host, "add", ".wharnex/knowledge/topic.md")
	repositoryfixture.Git(t, host, "-c", "user.name=T", "-c", "user.email=t@example.invalid", "commit", "-qm", "knowledge")
	if err := os.WriteFile(filepath.Join(host, "visible.txt"), []byte("planner-visible drift\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(managed, "topic.md"), []byte("runtime knowledge drift\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	base, err := requestsnapshot.CaptureRequestBase(context.Background(), host, "req_managed")
	if err != nil {
		t.Fatalf("capture request base: %v", err)
	}
	visible, exists, err := repositoryhistory.ReadFileAtRef(context.Background(), host, base, "visible.txt")
	if err != nil || !exists || visible != "planner-visible drift\n" {
		t.Fatalf("planner-visible drift was not captured: exists=%v err=%v content=%q", exists, err, visible)
	}
	knowledge, exists, err := repositoryhistory.ReadFileAtRef(context.Background(), host, base, ".wharnex/knowledge/topic.md")
	if err != nil || !exists || knowledge != "committed knowledge\n" {
		t.Fatalf("managed runtime drift leaked into request base: exists=%v err=%v content=%q", exists, err, knowledge)
	}
	current, err := os.ReadFile(filepath.Join(managed, "topic.md"))
	if err != nil || string(current) != "runtime knowledge drift\n" {
		t.Fatalf("capture disturbed managed working tree: err=%v content=%q", err, current)
	}
}
