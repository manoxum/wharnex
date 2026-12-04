package app

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/session/residency"
)

// Regression test: a session whose sandbox verification already succeeded
// and recorded "verified" with a host-applicable candidate must not be left
// stuck there forever if the backend exits (crash, restart, redeploy) before
// the automatic post-verification Apply runs. The protocol forbids a second
// host-apply approval, so nothing else — not the frontend, not an operator —
// is expected to unstick it; only the engine itself can, on its next startup.
func TestStartupReconciliationAppliesAStrandedVerifiedCandidate(t *testing.T) {
	root := t.TempDir()
	file := filepath.Join(root, "shared.txt")
	if err := os.WriteFile(file, []byte("one\ntwo\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	plan := domain.ExecutionPlan{
		Protocol: domain.ProtocolV1, PlanID: "stranded-plan", RequestID: "stranded-request", Status: "ready",
		Summary: "append a line", CommitMessage: "feat(demo): append a line", Risk: "low",
		Operations: []domain.Operation{{Type: "apply_patch", Patch: "--- a/shared.txt\n+++ b/shared.txt\n@@ -1,2 +1,3 @@\n one\n two\n+MINE\n"}},
	}
	service := baseRootService(plan)
	started, err := service.StartSessionWithModes(context.Background(), root, domain.ExecutionModeProtected, domain.AutomationModeManual)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err = service.SubmitMessage(context.Background(), started.ID, "change"); err != nil {
		t.Fatal(err)
	}
	// approved=false: the plan does not require approval (low risk, Manual
	// mode), so verification runs and completes, but Execute's own inline
	// host-apply hook only fires when the caller passed approved=true — this
	// reproduces exactly the gap where the process could exit right after
	// recording "verified" and before ever attempting the Apply.
	result, verified, err := service.Execute(context.Background(), started.ID, false)
	if err != nil || !result.Success {
		t.Fatalf("sandbox verification should succeed: result=%#v err=%v", result, err)
	}
	if verified.State != "verified" || len(hostApplicablePendingChanges(pendingHostChanges(verified))) == 0 {
		t.Fatalf("expected a stranded verified candidate, got state=%q pending=%d", verified.State, len(verified.PendingHostChanges))
	}

	// Simulate a backend restart: construct a fresh Service bound to the same
	// durable store, exactly as cmd/harness/main.go does on every boot.
	restarted := NewService(service.store, service.bus, service.context, fakePlanner{plan}, service.policy, service.runner)

	deadline := time.Now().Add(2 * time.Second)
	var current domain.Session
	for {
		var getErr error
		current, getErr = restarted.store.Get(started.ID)
		if getErr != nil {
			t.Fatal(getErr)
		}
		if current.State == "applied" {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("startup reconciliation did not apply the stranded candidate: state=%q pending=%d", current.State, len(current.PendingHostChanges))
		}
		time.Sleep(10 * time.Millisecond)
	}
	if len(current.PendingHostChanges) != 0 {
		t.Fatalf("startup reconciliation left an unapplied candidate behind: %#v", current.PendingHostChanges)
	}
	merged, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(merged), "MINE") {
		t.Fatalf("startup reconciliation did not apply the verified patch to the host:\n%s", merged)
	}
	// The reconciliation goroutine's integration-branch cleanup runs after the
	// state write observed above; give it a moment to finish before
	// t.TempDir() removes the root out from under a still-running git
	// subprocess.
	time.Sleep(100 * time.Millisecond)
}

// Regression test for a restart after the host already contains the verified
// candidate but HEAD no longer contains its integration commit. Manual commit
// mode creates exactly this shape deliberately: the integration is verified,
// then HEAD is moved back while the result stays on disk for the operator to
// commit. Startup reconciliation must settle that durable candidate instead of
// executing the same patch again.
func TestStartupReconciliationDoesNotReplayMaterializedManualCandidate(t *testing.T) {
	requireGitForApp(t)
	root := gitRepo(t, "shared.txt", "old\n")
	base := headOf(t, root)

	if err := os.WriteFile(filepath.Join(root, "shared.txt"), []byte("new\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	runGitForApp(t, root, "add", "shared.txt")
	runGitForApp(t, root, "commit", "-qm", "candidate")
	candidateCommit := headOf(t, root)
	runGitForApp(t, root, "reset", "--mixed", "--quiet", base)

	change := candidateFor("req-restart", "plan-restart", "shared.txt")
	change.IntegrationCommit = candidateCommit
	change.IntegrationBranch = "whx/req-restart"
	change.Execution = domain.ExecutionResult{PlanID: change.Plan.PlanID, Success: true, CompletedAt: time.Now().UTC()}
	change.VerifiedAt = change.Execution.CompletedAt

	service := baseRootService(change.Plan)
	seeded := domain.Session{
		ID: "ses-restart-materialized", ProjectPath: root,
		ExecutionMode: domain.ExecutionModeProtected, AutomationMode: domain.AutomationModeAuto,
		State: "verified", Plan: &change.Plan, LastExecution: &change.Execution,
		PendingHostChanges: []domain.PendingHostChange{change},
	}
	if err := service.store.Put(seeded); err != nil {
		t.Fatal(err)
	}

	restarted := NewService(service.store, service.bus, service.context, fakePlanner{change.Plan}, service.policy, service.runner)
	deadline := time.Now().Add(2 * time.Second)
	for {
		current, err := restarted.store.Get(seeded.ID)
		if err != nil {
			t.Fatal(err)
		}
		if current.State == "applied" {
			if len(current.PendingHostChanges) != 0 {
				t.Fatalf("settled restart left a pending candidate: %#v", current.PendingHostChanges)
			}
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("restart did not settle the already materialized candidate: state=%q pending=%d", current.State, len(current.PendingHostChanges))
		}
		time.Sleep(10 * time.Millisecond)
	}

	if head := headOf(t, root); head != base {
		t.Fatalf("startup must not merge the candidate again: head=%s base=%s", head, base)
	}
	body, err := os.ReadFile(filepath.Join(root, "shared.txt"))
	if err != nil {
		t.Fatal(err)
	}
	if string(body) != "new\n" {
		t.Fatalf("startup changed the already materialized result: %q", body)
	}
}

// The startup stranded-Apply pass decides from the store's slim scan view and
// hydrates only a session it repairs. If the slim projection ever drops a field
// these decisions read, startup would silently skip a stranded candidate, so the
// decisions must agree on the slim and the whole aggregate.
func TestStartupApplyDecisionsAgreeOnSlimScanView(t *testing.T) {
	plan := domain.ExecutionPlan{Protocol: domain.ProtocolV1, PlanID: "plan", RequestID: "req-fix", Status: "ready",
		Operations: []domain.Operation{{Type: "apply_patch", Patch: "--- a/a\n+++ b/a\n@@ -1 +1 @@\n-a\n+b\n"}}}
	execution := domain.ExecutionResult{PlanID: "plan", Success: true, CompletedAt: time.Now().UTC()}
	heavy := func(item domain.Session) domain.Session {
		item.Context.Manifest.Files = []domain.ContextFile{{Path: "big.txt"}}
		item.RequestKnowledge = map[string]domain.RequestKnowledgeSnapshot{"req-fix": {}}
		item.RequestSupportArtifacts = map[string][]domain.RequestSupportArtifact{"req-fix": {{Path: "capsule.json"}}}
		item.BaselineFileSnapshots = map[string]map[string]string{"base": {"a": "sha"}}
		item.RequestLineages = map[string]domain.RequestLineage{"req-fix": {RequestID: "req-fix", RootRequestID: "req-root", Kind: requestKindRepair}}
		return item
	}
	stranded := heavy(domain.Session{ID: "ses_stranded", ExecutionMode: domain.ExecutionModeProtected, State: "verified", Plan: &plan,
		PendingHostChanges: []domain.PendingHostChange{{Plan: plan, Execution: execution}}})
	missingEvidence := heavy(domain.Session{ID: "ses_applied", ExecutionMode: domain.ExecutionModeProtected, State: "applied", Plan: &plan, LastExecution: &execution})
	applied := heavy(domain.Session{ID: "ses_done", State: "applied", LastAppliedChanges: []domain.PendingHostChange{{Plan: plan, Execution: execution}}})
	for _, item := range []domain.Session{stranded, missingEvidence, applied} {
		slim := residency.Slim(item)
		if strandedHostApply(slim) != strandedHostApply(item) || appliedEvidenceMissing(slim) != appliedEvidenceMissing(item) {
			t.Fatalf("%s: startup decisions differ on the slim view", item.ID)
		}
		if requestRootFor(slim, "req-fix") != requestRootFor(item, "req-fix") || len(slim.LastAppliedChanges) != len(item.LastAppliedChanges) {
			t.Fatalf("%s: applied-failure resolution inputs differ on the slim view", item.ID)
		}
	}
	if !strandedHostApply(stranded) || !appliedEvidenceMissing(missingEvidence) {
		t.Fatal("fixtures no longer exercise the stranded and missing-evidence branches")
	}
}
