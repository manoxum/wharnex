package hostverification_test

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/audit"
	"kernl.local/harness/backend/internal/contextbundle"
	"kernl.local/harness/backend/internal/domain"
	manualplanner "kernl.local/harness/backend/internal/planner/manual"
	"kernl.local/harness/backend/internal/policy"
	"kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/session"
)

func TestProtectedExecutionPausesBeforeStagingLocalSubmoduleEdits(t *testing.T) {
	ctx := context.Background()
	path := "sub/app/lib.txt"
	root, origin := t.TempDir(), t.TempDir()
	for _, repository := range []string{root, origin} {
		git(t, repository, "init", "-q", "-b", "main")
		git(t, repository, "config", "user.name", "Tester")
		git(t, repository, "config", "user.email", "test@example.invalid")
	}
	write(t, filepath.Join(origin, "lib.txt"), "content\n", 0o600)
	git(t, origin, "add", "lib.txt")
	git(t, origin, "commit", "-qm", "chore: initial submodule")
	git(t, root, "-c", "protocol.file.allow=always", "submodule", "add", "-q", "--", origin, "sub/app")
	git(t, root, "commit", "-qm", "chore: initial superproject")
	child := filepath.Join(root, "sub", "app")
	store := session.NewStore()
	service := app.NewService(store, audit.NewBus(), contextbundle.NewBuilder(1<<20, 1<<20), manualplanner.New(), policy.NewEngine(), sandbox.NewLocalRunner())
	started, err := service.StartSessionWithModes(ctx, root, domain.ExecutionModeProtected, domain.AutomationModeAutoApprove)
	if err != nil {
		t.Fatal(err)
	}

	plan := &domain.ExecutionPlan{
		Protocol: domain.ProtocolV1, PlanID: "plan_submodule", RequestID: "req_submodule", Status: "ready",
		CommitMessage: "feat: update lib",
		Operations:    []domain.Operation{{Type: "apply_patch", Patch: "--- a/" + path + "\n+++ b/" + path + "\n@@ -1 +1,2 @@\n content\n+added\n"}},
	}
	setPlan := func() {
		t.Helper()
		if _, err := store.Update(started.ID, func(item *domain.Session) error {
			item.Plan = plan
			item.Policy = &domain.PolicyDecision{Allowed: true}
			item.LastRequestID = plan.RequestID
			item.State = "planned"
			return nil
		}); err != nil {
			t.Fatal(err)
		}
	}
	writeLocal := func(name, content string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(child, name), []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	writeLocal("lib.txt", "content\noperator edit\n")
	git(t, child, "add", "lib.txt")
	setPlan()
	result, blocked, err := service.Execute(ctx, started.ID, false)
	if !errors.Is(err, app.ErrHostWorkingStateBlocked) || !strings.Contains(err.Error(), path) {
		t.Fatalf("expected local block for %s, got %v", path, err)
	}
	if result.Success || len(result.Commands) != 0 || len(blocked.PendingHostChanges) != 0 || blocked.FailureKind != domain.FailureKindHostWorkingStateBlocked || blocked.PlannerInFlight || blocked.RepairAttempt != 0 {
		t.Fatalf("unexpected result after local block: execution=%+v failure_kind=%s repair=%d pending=%d", result, blocked.FailureKind, blocked.RepairAttempt, len(blocked.PendingHostChanges))
	}

	git(t, child, "restore", "--staged", "lib.txt")
	writeLocal("lib.txt", "content\n")
	writeLocal("draft.txt", "unrelated edit\n")
	setPlan()
	result, verified, err := service.Execute(ctx, started.ID, false)
	if err != nil || !result.Success || len(verified.PendingHostChanges) != 1 {
		t.Fatalf("unrelated dirt must allow isolated verification: %+v, %v", result, err)
	}
	if err := os.WriteFile(filepath.Join(root, "README.md"), []byte("operator root edit\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	readGit := func(args ...string) string {
		t.Helper()
		output, err := exec.Command("git", append([]string{"-C", root}, args...)...).CombinedOutput()
		if err != nil {
			t.Fatalf("git %v: %v: %s", args, err, output)
		}
		return string(output)
	}
	rootHead, rootStatus := readGit("rev-parse", "HEAD"), readGit("status", "--porcelain")
	_, err = service.ApplyToHost(ctx, started.ID)
	if !errors.Is(err, app.ErrHostWorkingStateBlocked) || !strings.Contains(err.Error(), "sub/app") {
		t.Fatalf("expected Apply to block before moving the owned checkout: %v", err)
	}
	if readGit("rev-parse", "HEAD") != rootHead || readGit("status", "--porcelain") != rootStatus {
		t.Fatal("blocked Apply committed or staged the operator's work")
	}
	current, err := store.Get(started.ID)
	if err != nil || current.State != "verified" || len(current.PendingHostChanges) != 1 {
		t.Fatalf("blocked Apply lost its verified candidate: %v, %v", current.State, err)
	}
	if err := os.Rename(filepath.Join(child, "draft.txt"), filepath.Join(t.TempDir(), "draft.txt")); err != nil {
		t.Fatal(err)
	}
	applied, err := service.ApplyToHost(ctx, started.ID)
	if err != nil || applied.State != "applied" {
		t.Fatalf("retry did not apply the retained candidate: %s, %v", applied.State, err)
	}
	content, err := os.ReadFile(filepath.Join(child, "lib.txt"))
	if err != nil || string(content) != "content\nadded\n" {
		t.Fatalf("retry left unexpected submodule content: %q, %v", content, err)
	}
}
