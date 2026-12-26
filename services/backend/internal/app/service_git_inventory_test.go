package app

import (
	"context"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestGitRepositoryRootReusesOnlyTheInventoryOfItsProject(t *testing.T) {
	ctx, service := context.Background(), &Service{}
	project, other := t.TempDir(), t.TempDir()
	for _, root := range []string{project, other} {
		if output, err := exec.Command("git", "init", "-q", root).CombinedOutput(); err != nil {
			t.Fatalf("git init: %s", output)
		}
	}
	inventory, err := measureGitInventory(ctx, project)
	if err != nil {
		t.Fatal(err)
	}
	inventory.repositories[0].Label = "shared"
	shared := WithGitInventory(ctx, inventory)

	root, _, repositories, err := service.gitRepositoryRoot(shared, project)
	if err != nil || repositories[0].Label != "shared" {
		t.Fatalf("the shared inventory was not reused: %v %+v", err, repositories)
	}
	repositories[0].Label = "changed by a caller"
	if inventory.repositories[0].Label != "shared" {
		t.Fatal("a caller changed the shared inventory")
	}
	if want, _ := filepath.EvalSymlinks(project); root != want && root != project {
		t.Fatalf("root = %q, want %q", root, project)
	}
	if _, _, repositories, err = service.gitRepositoryRoot(shared, other); err != nil || repositories[0].Label == "shared" {
		t.Fatalf("another project must be measured on its own: %v %+v", err, repositories)
	}
	if _, _, repositories, err = service.gitRepositoryRoot(ctx, project); err != nil || repositories[0].Label == "shared" {
		t.Fatalf("a read without a shared inventory must measure: %v %+v", err, repositories)
	}
	if _, _, _, err = service.gitRepositoryRoot(WithGitRepository(shared, "../escape"), project); err == nil {
		t.Fatal("an unmeasured path must stay refused")
	}
}
