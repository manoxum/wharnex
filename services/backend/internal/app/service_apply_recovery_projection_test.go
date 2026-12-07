package app

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/audit"
	contextbundle "kernl.local/harness/backend/internal/contextbundle"
	"kernl.local/harness/backend/internal/domain"
	manualplanner "kernl.local/harness/backend/internal/planner/manual"
	"kernl.local/harness/backend/internal/policy"
	"kernl.local/harness/backend/internal/selfevolution"
	"kernl.local/harness/backend/internal/selfevolution/buildhost"
	"kernl.local/harness/backend/internal/session"
)

func TestApplyRecoveryProjectsSelfEvolutionBusyWithoutDiscardingCandidate(t *testing.T) {
	service, seeded := verifiedApplyRecoveryFixture(t)
	updated, err := service.TriggerApplyFailureRepair(context.Background(), seeded.ID, selfevolution.ErrBusy)
	if err != nil {
		t.Fatal(err)
	}
	assertApplyRecoveryRetainsCandidate(t, updated, domain.FailureKindSelfEvolutionBusy, "self-evolution transaction is already active")
}

func TestPrepareSelfEvolutionApplyRecordsBlockedArtifactsBeforeIntegration(t *testing.T) {
	service, seeded := verifiedApplyRecoveryFixture(t)
	service.selfEvolution = selfevolution.New(seeded.ProjectPath)
	output := filepath.Join(seeded.ProjectPath, "dist")
	if err := os.Symlink(t.TempDir(), output); err != nil {
		t.Fatal(err)
	}
	plan := &seeded.PendingHostChanges[0].Plan
	_, updated, err := service.prepareSelfEvolutionApply(seeded, plan.PlanID, planPatches(plan))
	var blocked *buildhost.ArtifactAccessError
	if !errors.As(err, &blocked) {
		t.Fatalf("expected typed artifact blocker, got %v", err)
	}
	assertApplyRecoveryRetainsCandidate(t, updated, domain.FailureKindSelfEvolutionArtifacts, output)
	stored, err := service.store.Get(seeded.ID)
	if err != nil {
		t.Fatal(err)
	}
	assertApplyRecoveryRetainsCandidate(t, stored, domain.FailureKindSelfEvolutionArtifacts, output)
}

func verifiedApplyRecoveryFixture(t *testing.T) (*Service, domain.Session) {
	t.Helper()
	store := session.NewStore()
	service := NewService(store, audit.NewBus(), contextbundle.NewBuilder(1<<20, 1<<20), manualplanner.New(), policy.NewEngine(), fakeRunner{})
	started, err := service.StartSessionWithModes(context.Background(), t.TempDir(), domain.ExecutionModeProtected, domain.AutomationModeAuto)
	if err != nil {
		t.Fatal(err)
	}
	patch := "--- a/a.txt\n+++ b/a.txt\n@@ -1 +1 @@\n-old\n+new\n"
	seeded, err := store.Update(started.ID, func(item *domain.Session) error {
		item.State = "verified"
		item.LastRequestID = "req-original"
		item.LastExecution = &domain.ExecutionResult{PlanID: "plan-original", Success: true}
		item.PendingHostChanges = []domain.PendingHostChange{{Plan: domain.ExecutionPlan{
			PlanID: "plan-original", Operations: []domain.Operation{{Type: "apply_patch", Patch: patch}},
		}}}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	return service, seeded
}

func assertApplyRecoveryRetainsCandidate(t *testing.T, updated domain.Session, kind, detail string) {
	t.Helper()
	if updated.State != "verified" || len(updated.PendingHostChanges) != 1 {
		t.Fatalf("verified candidate was not retained: state=%q pending=%d", updated.State, len(updated.PendingHostChanges))
	}
	if updated.FailureKind != kind {
		t.Fatalf("failure kind=%q want %q", updated.FailureKind, kind)
	}
	if !strings.Contains(updated.LastRepairError, detail) {
		t.Fatalf("local recovery detail missing %q: %q", detail, updated.LastRepairError)
	}
	if updated.LastRequestID != "req-original" || updated.LastManualPrompt != "" || len(updated.PendingManualRequestIDs) != 0 {
		t.Fatalf("local coordination failure incorrectly opened a GPT repair: %#v", updated)
	}
}
