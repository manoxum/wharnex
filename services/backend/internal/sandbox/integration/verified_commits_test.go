package integration_test

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	sandboxapi "kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
)

func TestCommitVerifiedPatchCreatesRealCommitOnNewBranch(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "hello.txt", "before\n")
	sandbox := repositoryfixture.Clone(t, host)
	if err := os.WriteFile(filepath.Join(sandbox, "hello.txt"), []byte("after\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	sha, err := sandboxapi.CommitVerifiedPatch(context.Background(), sandbox, "whx/req-1", "fix: update hello.txt", []string{"hello.txt"})
	if err != nil {
		t.Fatal(err)
	}
	if sha == "" {
		t.Fatal("expected a non-empty commit sha")
	}
	branch := repositoryfixture.Git(t, sandbox, "rev-parse", "--abbrev-ref", "HEAD")
	if branch != "whx/req-1" {
		t.Fatalf("expected to be on the new branch, got %q", branch)
	}
	author := repositoryfixture.Git(t, sandbox, "log", "-1", "--format=%an <%ae>")
	if author != "Wharnex <wharness@localhost>" {
		t.Fatalf("unexpected commit author: %q", author)
	}
	message := repositoryfixture.Git(t, sandbox, "log", "-1", "--format=%s")
	if message != "fix: update hello.txt" {
		t.Fatalf("unexpected commit message: %q", message)
	}
}

func TestCommitVerifiedPatchAllowEmptyKeepsLegacyCandidateTraceable(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "hello.txt", "already present\n")
	workspace := repositoryfixture.Clone(t, host)
	before := repositoryfixture.Git(t, workspace, "rev-parse", "HEAD")
	sha, err := sandboxapi.CommitVerifiedPatchAllowEmpty(context.Background(), workspace, "whx/req-legacy-noop", "fix: retain legacy candidate", []string{"hello.txt"})
	if err != nil {
		t.Fatal(err)
	}
	if sha == "" || sha == before {
		t.Fatalf("expected a distinct traceable commit, before=%s after=%s", before, sha)
	}
	if changed := repositoryfixture.Git(t, workspace, "diff", "--name-only", before, sha); changed != "" {
		t.Fatalf("the compatibility commit must stay content-empty, got %q", changed)
	}
}

// TestCommitVerifiedPatchToleratesNoopAfterVerification reproduces a real
// production incident: a focused conflict-resolution round replays a
// resolution patch that, once applied on top of the tree the new integration
// branch is being extended from, reproduces content the branch already
// carries for those exact paths — verification (patch application + every
// gate) already ran successfully against this workspace before commit is
// ever reached, so this can only mean the target already holds the resolved
// content, never that the patch failed to apply. The strict CommitVerifiedPatch
// used to hard-fail here with Git's own "nothing to commit, working tree
// clean", which discarded an already-verified candidate and reproduced
// identically on every retry because no further source mutation could ever
// change the outcome. It must now record a traceable empty commit instead,
// exactly like CommitVerifiedPatchAllowEmpty already does for a legacy
// candidate.
func TestCommitVerifiedPatchToleratesNoopAfterVerification(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "TODO.md", "- resolved entry\n")
	workspace := repositoryfixture.Clone(t, host)
	before := repositoryfixture.Git(t, workspace, "rev-parse", "HEAD")
	// The workspace's TODO.md already matches the branch's own history byte
	// for byte, mirroring a resolution patch that reproduces what "ours"
	// already carries after BeginMergeResolution's checkout --ours.
	sha, err := sandboxapi.CommitVerifiedPatch(context.Background(), workspace, "whx/req-conflict-noop", "fix: reconcile TODO.md", []string{"TODO.md"})
	if err != nil {
		t.Fatalf("expected a verified no-op to be tolerated, got error: %v", err)
	}
	if sha == "" || sha == before {
		t.Fatalf("expected a distinct traceable commit, before=%s after=%s", before, sha)
	}
	if changed := repositoryfixture.Git(t, workspace, "diff", "--name-only", before, sha); changed != "" {
		t.Fatalf("the tolerated no-op commit must stay content-empty, got %q", changed)
	}
	branch := repositoryfixture.Git(t, workspace, "rev-parse", "--abbrev-ref", "HEAD")
	if branch != "whx/req-conflict-noop" {
		t.Fatalf("expected to be on the new branch, got %q", branch)
	}
}

// TestCommitVerifiedPatchIgnoresUnrelatedDirtyFiles reproduces a real
// production incident: workspacecopy.Copy overlays the host's current on-disk
// content onto the sandbox's working tree (so it matches the content-hash
// baseline the plan was verified against), which means any of the
// operator's OWN unrelated uncommitted edits to other files ride along in
// that same working tree, untracked by the sandbox's cloned git history.
// CommitVerifiedPatch must stage only the plan's own declared paths, never
// "whatever is dirty" — otherwise that unrelated drift gets folded into the
// "verified patch" commit and collides with the host's own pre-merge dirty
// snapshot (snapshotUncommittedHostState) as a spurious merge conflict on
// a file the plan never touched.
func TestCommitVerifiedPatchIgnoresUnrelatedDirtyFiles(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "hello.txt", "before\n")
	if err := os.WriteFile(filepath.Join(host, "unrelated.txt"), []byte("committed\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, host, "add", "unrelated.txt")
	repositoryfixture.Git(t, host, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "add unrelated file")
	sandbox := repositoryfixture.Clone(t, host)
	// Mirrors workspacecopy.Copy's disk overlay: the sandbox's working tree carries
	// operator drift the sandbox's git history knows nothing about.
	if err := os.WriteFile(filepath.Join(sandbox, "unrelated.txt"), []byte("operator's own uncommitted edit\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(sandbox, "hello.txt"), []byte("after\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := sandboxapi.CommitVerifiedPatch(context.Background(), sandbox, "whx/req-unrelated", "fix: update hello.txt", []string{"hello.txt"}); err != nil {
		t.Fatal(err)
	}
	status := repositoryfixture.Git(t, sandbox, "status", "--porcelain")
	if !strings.HasSuffix(status, "unrelated.txt") {
		t.Fatalf("expected the unrelated drift to remain uncommitted in the sandbox working tree, got %q", status)
	}
	committed := repositoryfixture.Git(t, sandbox, "show", "HEAD:unrelated.txt")
	if committed != "committed" {
		t.Fatalf("expected the integration commit to retain the original committed content, got %q", committed)
	}
	changedFiles := repositoryfixture.Git(t, sandbox, "diff", "--name-only", "HEAD~1", "HEAD")
	if changedFiles != "hello.txt" {
		t.Fatalf("expected only hello.txt in the verified commit, got %q", changedFiles)
	}
}
