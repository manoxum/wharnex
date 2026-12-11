package buildhost_test

import (
	"kernl.local/harness/backend/internal/projectstate"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/selfevolution"
)

const artifactTestPatch = "--- a/hello.txt\n+++ b/hello.txt\n@@ -1 +1 @@\n-before\n+after\n"

func TestPrepareBlocksReadOnlyGeneratedDirectoryBeforeStartingBatch(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires an unprivileged runtime user")
	}
	root := fakeRoot(t)
	asset := filepath.Join(root, "services/frontend/dist/monaco/vs/loader.js")
	mustWrite(t, asset, "known-good", 0o644)
	dir := filepath.Dir(asset)
	if err := os.Chmod(dir, 0o555); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chmod(dir, 0o755) })
	manager := selfevolution.New(root)

	tx, err := manager.Prepare("ses-1", "plan-1", []string{artifactTestPatch})
	if err == nil {
		defer tx.Release()
		defer func() { _ = os.Chmod(filepath.Join(tx.Dir, "runtime/frontend-dist/monaco/vs"), 0o755) }()
		t.Fatal("Prepare accepted an output the runtime could not roll back")
	}
	if !strings.Contains(err.Error(), dir) {
		t.Fatalf("want blocked directory %s, got %v", dir, err)
	}
	state := filepath.Join(externalState(t, root), "self-evolution")
	if entries, err := os.ReadDir(state); err != nil || len(entries) != 0 {
		t.Fatalf("preflight left transaction state: %v, %v", entries, err)
	}
	if data, err := os.ReadFile(asset); err != nil || string(data) != "known-good" {
		t.Fatalf("preflight changed the generated asset: %q, %v", data, err)
	}
	if err := os.Chmod(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	tx, err = manager.Prepare("ses-1", "plan-1", []string{artifactTestPatch})
	if err != nil {
		t.Fatalf("the same candidate must remain retryable: %v", err)
	}
	tx.Release()
}

func TestPrepareKeepsPendingBatchWhenExtensionOutputIsSymlinked(t *testing.T) {
	root := fakeRoot(t)
	manager := selfevolution.New(root)
	tx, err := manager.Prepare("ses-1", "plan-1", []string{artifactTestPatch})
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Release()
	if err := manager.RecordStatus(tx, "ses-1", "plan-1", "restart_pending", "ready"); err != nil {
		t.Fatal(err)
	}
	tx.ReleaseStage()
	output := filepath.Join(root, "dist")
	if err := os.Symlink(t.TempDir(), output); err != nil {
		t.Fatal(err)
	}
	if _, err := manager.Prepare("ses-2", "plan-2", []string{artifactTestPatch}); err == nil || !strings.Contains(err.Error(), output) {
		t.Fatalf("want blocked symlink %s, got %v", output, err)
	}
	plans, err := tx.PendingPlans()
	if err != nil || len(plans) != 1 || plans[0].PlanID != "plan-1" {
		t.Fatalf("blocked extension altered batch membership: %v, %v", plans, err)
	}
	if status, err := manager.LastStatus(); err != nil || status.Phase != "restart_pending" || status.PlanID != "plan-1" {
		t.Fatalf("blocked extension altered pending status: %#v, %v", status, err)
	}
	if _, err := os.Stat(filepath.Join(externalState(t, root), "self-evolution/active.lock")); err != nil {
		t.Fatalf("pending batch lost its lock: %v", err)
	}
	if _, err := os.Stat(filepath.Join(externalState(t, root), "self-evolution/stage.lock")); !os.IsNotExist(err) {
		t.Fatalf("blocked extension left its stage lock: %v", err)
	}
}

func externalState(t *testing.T, root string) string {
	t.Helper()
	state, err := projectstate.Ensure(root)
	if err != nil {
		t.Fatal(err)
	}
	return state
}
