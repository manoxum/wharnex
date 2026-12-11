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

func TestRepositoryTreeSupportsNestedSubmodules(t *testing.T) {
	repositoryfixture.Require(t)
	leaf := repositoryfixture.New(t, "leaf.txt", "before\n")
	child := repositoryfixture.New(t, "child.txt", "child\n")
	gitAllowFile(t, child, "submodule", "add", "-q", "--", leaf, "modules/leaf")
	repositoryfixture.Git(t, child, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "add leaf")
	root := repositoryfixture.New(t, "root.txt", "root\n")
	gitAllowFile(t, root, "submodule", "add", "-q", "--", child, "modules/child")
	repositoryfixture.Git(t, root, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "add child")
	gitAllowFile(t, root, "submodule", "update", "--init", "--recursive")

	workspace, err := workspacecopy.Copy(root)
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(workspace.Path)
	patch := "diff --git a/modules/child/modules/leaf/leaf.txt b/modules/child/modules/leaf/leaf.txt\n--- a/modules/child/modules/leaf/leaf.txt\n+++ b/modules/child/modules/leaf/leaf.txt\n@@ -1 +1 @@\n-before\n+after\n"
	result, err := sandboxapi.NewLocalRunner().ApplyPatch(context.Background(), workspace, patch)
	if err != nil || !result.Success {
		t.Fatalf("apply nested patch: result=%+v err=%v", result, err)
	}
	branch := "whx/req-recursive-submodule"
	_, integrations, err := sandboxapi.CommitVerifiedRepositoryTree(context.Background(), workspace.Path, root, branch, "feat: update nested leaf", []string{"modules/child/modules/leaf/leaf.txt"}, false)
	if err != nil {
		t.Fatal(err)
	}
	if len(integrations) != 2 || integrations[0].Path != "modules/child" || integrations[1].Path != "modules/child/modules/leaf" {
		t.Fatalf("nested repository candidates = %+v", integrations)
	}
	merge, err := sandboxapi.MergeRepositoryTreeOnHost(context.Background(), root, branch, "", integrations)
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(root, "modules", "child", "modules", "leaf", "leaf.txt"))
	if err != nil || string(data) != "after\n" {
		t.Fatalf("recursive checkout was not synchronized: %q err=%v", data, err)
	}
	if _, err := sandboxapi.RevertRepositoryTreeMerge(context.Background(), root, merge.PreMergeSHA, integrations); err != nil {
		t.Fatal(err)
	}
	data, err = os.ReadFile(filepath.Join(root, "modules", "child", "modules", "leaf", "leaf.txt"))
	if err != nil || string(data) != "before\n" {
		t.Fatalf("recursive rollback was not synchronized: %q err=%v", data, err)
	}
}
