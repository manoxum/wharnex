package app

import (
	"kernl.local/harness/backend/internal/app/dependencyhydration"

	"errors"
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/policy"
	"testing"

	"context"

	"kernl.local/harness/backend/internal/audit"
	contextbundle "kernl.local/harness/backend/internal/contextbundle"

	manualplanner "kernl.local/harness/backend/internal/planner/manual"

	"kernl.local/harness/backend/internal/session"
)

func TestNormalizePreflightCommandFailureDoesNotReportExitZero(t *testing.T) {
	command := domain.CommandSpec{Argv: []string{"go", "test", "./internal/app"}, Cwd: "services/backend"}
	result := normalizePreflightCommandFailure(command, domain.CommandResult{}, errors.New("offline sandbox dependencies unavailable"))
	if result.ExitCode != -1 || result.Success || len(result.Argv) != 3 || result.Stderr == "" {
		t.Fatalf("preflight failure was not made explicit: %#v", result)
	}
}

func TestRetryDependencyNetworkRecoversFromPlannerReportedInfrastructureFailure(t *testing.T) {
	root := t.TempDir()
	service := NewService(session.NewStore(), audit.NewBus(), contextbundle.NewBuilder(1<<20, 1<<20), manualplanner.New(), policy.NewEngine(), fakeRunner{})
	started, err := service.StartSessionWithModes(context.Background(), root, domain.ExecutionModeProtected, domain.AutomationModeAuto)
	if err != nil {
		t.Fatal(err)
	}
	_, prompted, err := service.SubmitMessage(context.Background(), started.ID, "fix feature")
	if err != nil {
		t.Fatal(err)
	}
	requestID := prompted.LastRequestID
	seedFailedPlanForRepair(t, service, started.ID, requestID)

	bundle := makeFailedBundleWithReason(t, requestID, "offline_host_go_module_cache", false)
	if _, err := service.SubmitExecutionBundle(context.Background(), started.ID, "whx_bundle_res_system_"+requestID+".zip", bundle); err != nil {
		t.Fatal(err)
	}

	updated, err := service.RetryDependencyNetwork(context.Background(), started.ID, true)
	if err != nil {
		t.Fatalf("RetryDependencyNetwork should recover from a planner-reported infrastructure failure: %v", err)
	}
	if updated.Plan == nil {
		t.Fatal("recovered session lost its plan")
	}
	foundHydration := false
	for _, op := range updated.Plan.Operations {
		if op.Type == "command" && dependencyhydration.IsHydration(op.Command) {
			foundHydration = true
		}
	}
	if !foundHydration {
		t.Fatal("recovered plan did not gain a go mod download hydration operation")
	}
}
