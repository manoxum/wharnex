package integration_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	sandboxapi "kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
	"kernl.local/harness/backend/internal/sandbox/workspacecopy"
)

func TestRepositoryTreeVersionsSubmoduleAndRollsBackAtomically(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "services/admin")
	repositoryfixture.Git(t, filepath.Join(host, "services", "admin"), "switch", "-qc", "devup")
	workspace, err := workspacecopy.Copy(host)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(workspace.Path)

	patch := "diff --git a/services/admin/lib.txt b/services/admin/lib.txt\n--- a/services/admin/lib.txt\n+++ b/services/admin/lib.txt\n@@ -1 +1 @@\n-v1\n+v2\n"
	result, err := sandboxapi.NewLocalRunner().ApplyPatch(context.Background(), workspace, patch)
	if err != nil || !result.Success {
		t.Fatalf("apply nested patch: result=%+v err=%v", result, err)
	}
	branch := "whx/req-submodule-tree"
	rootCommit, integrations, err := sandboxapi.CommitVerifiedRepositoryTree(
		context.Background(), workspace.Path, host, branch, "feat: update admin", []string{"services/admin/lib.txt"}, false,
	)
	if err != nil {
		t.Fatal(err)
	}
	if rootCommit == "" || len(integrations) != 1 || integrations[0].Path != "services/admin" {
		t.Fatalf("unexpected repository candidates: root=%q nested=%+v", rootCommit, integrations)
	}
	if integrations[0].TargetBranch == "" || integrations[0].BaseCommit == "" {
		t.Fatalf("submodule branch identity was not retained: %+v", integrations[0])
	}
	if err := sandboxapi.ValidateRepositoryIntegrations(context.Background(), host, integrations); err != nil {
		t.Fatalf("verified nested candidate must be present locally: %v", err)
	}

	childBefore := repositoryfixture.Git(t, filepath.Join(host, "services", "admin"), "rev-parse", "HEAD")
	rootMerge, err := sandboxapi.MergeRepositoryTreeOnHost(context.Background(), host, branch, "", integrations)
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(host, "services", "admin", "lib.txt"))
	if err != nil || string(data) != "v2\n" {
		t.Fatalf("nested content was not applied: %q err=%v", data, err)
	}
	if recorded := repositoryfixture.Git(t, host, "rev-parse", "HEAD:services/admin"); recorded != integrations[0].Commit {
		t.Fatalf("superproject recorded %s, want %s", recorded, integrations[0].Commit)
	}
	if childBranch := repositoryfixture.Git(t, filepath.Join(host, "services", "admin"), "branch", "--show-current"); childBranch != integrations[0].TargetBranch {
		t.Fatalf("submodule branch changed to %q, want %q", childBranch, integrations[0].TargetBranch)
	}
	if err := sandboxapi.DeleteHostBranch(context.Background(), filepath.Join(host, "services", "admin"), branch); err != nil {
		t.Fatalf("remove temporary submodule branch: %v", err)
	}
	if childBranch := repositoryfixture.Git(t, filepath.Join(host, "services", "admin"), "branch", "--show-current"); childBranch != "devup" {
		t.Fatalf("temporary branch cleanup changed active branch to %q", childBranch)
	}

	if _, err := sandboxapi.RevertRepositoryTreeMerge(context.Background(), host, rootMerge.PreMergeSHA, integrations); err != nil {
		t.Fatal(err)
	}
	if got := repositoryfixture.Git(t, filepath.Join(host, "services", "admin"), "rev-parse", "HEAD"); got != childBefore {
		t.Fatalf("nested rollback restored %s, want %s", got, childBefore)
	}
	if childBranch := repositoryfixture.Git(t, filepath.Join(host, "services", "admin"), "branch", "--show-current"); childBranch != integrations[0].TargetBranch {
		t.Fatalf("rollback detached submodule from %q", integrations[0].TargetBranch)
	}
	if recorded := repositoryfixture.Git(t, host, "rev-parse", "HEAD:services/admin"); recorded != childBefore {
		t.Fatalf("superproject rollback recorded %s, want %s", recorded, childBefore)
	}
	if status := repositoryfixture.Git(t, host, "status", "--porcelain"); status != "" {
		t.Fatalf("repository tree remained dirty after rollback: %q", status)
	}
	data, err = os.ReadFile(filepath.Join(host, "services", "admin", "lib.txt"))
	if err != nil || string(data) != "v1\n" {
		t.Fatalf("nested content rollback failed: %q err=%v", data, err)
	}
}

func TestRepositoryTreeApplyIsIdempotentAfterNestedCommitAlreadyMerged(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "services/admin")
	repository := filepath.Join(host, "services", "admin")
	originalBranch := repositoryfixture.Git(t, repository, "branch", "--show-current")
	workspace, err := workspacecopy.Copy(host)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(workspace.Path)

	patch := "diff --git a/services/admin/lib.txt b/services/admin/lib.txt\n--- a/services/admin/lib.txt\n+++ b/services/admin/lib.txt\n@@ -1 +1 @@\n-v1\n+v2\n"
	result, err := sandboxapi.NewLocalRunner().ApplyPatch(context.Background(), workspace, patch)
	if err != nil || !result.Success {
		t.Fatalf("apply nested patch: result=%+v err=%v", result, err)
	}
	branch := "whx/req-partially-applied"
	_, integrations, err := sandboxapi.CommitVerifiedRepositoryTree(
		context.Background(), workspace.Path, host, branch, "fix: update admin", []string{"services/admin/lib.txt"}, false,
	)
	if err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, repository, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "merge", "--no-ff", "--no-edit", integrations[0].Branch)
	alreadyIntegrated := repositoryfixture.Git(t, repository, "rev-parse", "HEAD")
	// The retired unit engine did not persist checkout identity. Recovery
	// measures the already-advanced branch as the transaction's safe base.
	integrations[0].BaseCommit = alreadyIntegrated

	if err := sandboxapi.ValidateRepositoryIntegrations(context.Background(), host, integrations); err != nil {
		t.Fatalf("validate partially applied candidate: %v", err)
	}
	merge, err := sandboxapi.MergeRepositoryTreeOnHost(context.Background(), host, branch, "", integrations)
	if err != nil {
		t.Fatal(err)
	}
	if head := repositoryfixture.Git(t, repository, "rev-parse", "HEAD"); head != alreadyIntegrated {
		t.Fatalf("idempotent Apply rewound nested branch to %s, want %s", head, alreadyIntegrated)
	}
	if selected := repositoryfixture.Git(t, repository, "branch", "--show-current"); selected != originalBranch {
		t.Fatalf("idempotent Apply detached nested branch: %q", selected)
	}
	if recorded := repositoryfixture.Git(t, host, "rev-parse", "HEAD:services/admin"); recorded != alreadyIntegrated {
		t.Fatalf("superproject recorded %s, want already-integrated %s", recorded, alreadyIntegrated)
	}
	if _, err := sandboxapi.RevertRepositoryTreeMerge(context.Background(), host, merge.PreMergeSHA, integrations); err != nil {
		t.Fatal(err)
	}
	if head := repositoryfixture.Git(t, repository, "rev-parse", "HEAD"); head != alreadyIntegrated {
		t.Fatalf("rollback rewound pre-existing nested integration to %s", head)
	}
}
