package app

import (
	"context"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/app/hostverification"
	"kernl.local/harness/backend/internal/domain"
)

const observedCgoUnavailableOutput = "go: -race requires cgo; enable cgo by setting CGO_ENABLED=1\n"

// writeFailingGate installs an executable that reproduces a command failing
// with a given diagnostic and exit code, so the post-merge loop can be driven
// end to end without depending on which toolchain the test host happens to own.
func writeFailingGate(t *testing.T, diagnostic string, exitCode int) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "gate")
	script := "#!/bin/sh\nprintf '%s' " + shellQuote(diagnostic) + " >&2\nexit " + strconv.Itoa(exitCode) + "\n"
	if err := os.WriteFile(path, []byte(script), 0o700); err != nil {
		t.Fatal(err)
	}
	return path
}

func shellQuote(value string) string {
	quoted := "'"
	for _, r := range value {
		if r == '\'' {
			quoted += `'\''`
			continue
		}
		quoted += string(r)
	}
	return quoted + "'"
}

func applyWithPostMergeGate(t *testing.T, gate string, _ int) (*Service, string, domain.Session, error) {
	t.Helper()
	return applyWithHostVerification(t, domain.CommandSpec{Argv: []string{gate}, Cwd: ".", TimeoutSeconds: 30, ExpectedExitCodes: []int{0}})
}

func TestPostMergeGateTheHostCannotRunDoesNotDiscardTheVerifiedCandidate(t *testing.T) {
	gate := writeFailingGate(t, observedCgoUnavailableOutput, 2)
	service, host, applied, err := applyWithPostMergeGate(t, gate, 2)
	if err != nil {
		t.Fatalf("an unrunnable host gate must not fail the Apply: %v", err)
	}
	if applied.State != "applied" {
		t.Fatalf("session state = %q, want applied", applied.State)
	}
	if applied.LastRepairError != "" {
		t.Fatalf("no repair error may be recorded for an environment fault: %q", applied.LastRepairError)
	}
	merged, readErr := os.ReadFile(filepath.Join(host, "app.go"))
	if readErr != nil || string(merged) != "package main\n\nfunc main() {}\n" {
		t.Fatalf("the verified change was reverted: body=%q err=%v", merged, readErr)
	}

	var unsupported, summarized bool
	for _, event := range service.bus.History(applied.ID) {
		unsupported = unsupported || event.Type == "integration.verification_unsupported" && event.Data["reason"] == hostverification.UnsupportedToolchain
		summarized = summarized || event.Type == "host.applied" && event.Data["unverified_host_gates"] != nil
	}
	if !unsupported || !summarized {
		t.Fatalf("missing unsupported-gate evidence: gate=%t summary=%t", unsupported, summarized)
	}
}

func TestPostMergeRegressionStillRevertsTheHost(t *testing.T) {
	gate := writeFailingGate(t, "--- FAIL: TestEntryPoint (0.00s)\n    want 3, got 4\nFAIL\n", 1)
	_, host, applied, err := applyWithPostMergeGate(t, gate, 1)
	if err == nil {
		t.Fatal("a real post-merge regression must still fail the Apply")
	}
	if applied.State == "applied" {
		t.Fatal("a real post-merge regression must not reach the applied state")
	}
	reverted, readErr := os.ReadFile(filepath.Join(host, "app.go"))
	if readErr != nil || string(reverted) != "package main\n" {
		t.Fatalf("the host was not reverted: body=%q err=%v", reverted, readErr)
	}
}

// applyWithHostVerification drives a complete Git-native Apply whose single
// post-merge verification gate is the supplied failing executable.
func applyWithHostVerification(t *testing.T, gate domain.CommandSpec) (*Service, string, domain.Session, error) {
	t.Helper()
	requireGitForApp(t)
	service, _ := gitSurfaceService(t)
	host := gitRepo(t, "app.go", "package main\n")

	started, err := service.StartSessionWithModes(context.Background(), host, domain.ExecutionModeProtected, domain.AutomationModeManual)
	if err != nil {
		t.Fatal(err)
	}
	runGitForApp(t, host, "add", "-A")
	runGitForApp(t, host, "commit", "-qm", "chore: add project config")

	cloneParent := t.TempDir()
	candidate := filepath.Join(cloneParent, "candidate")
	runGitForApp(t, cloneParent, "clone", "-q", "--local", host, candidate)
	runGitForApp(t, candidate, "checkout", "-qb", "whx/req_gate")
	if err := os.WriteFile(filepath.Join(candidate, "app.go"), []byte("package main\n\nfunc main() {}\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	runGitForApp(t, candidate, "add", "app.go")
	runGitForApp(t, candidate, "commit", "-qm", "feat(app): add entry point")
	runGitForApp(t, candidate, "push", "-q", "--", host, "whx/req_gate:refs/heads/whx/req_gate")

	plan := domain.ExecutionPlan{
		Protocol: domain.ProtocolV1, PlanID: "plan_gate", RequestID: "req_gate", Status: "ready",
		Summary: "Add the application entry point.", CommitMessage: "feat(app): add entry point", Risk: "low",
		Operations:   []domain.Operation{{Type: "apply_patch", Patch: "--- a/app.go\n+++ b/app.go\n@@ -1 +1,3 @@\n package main\n+\n+func main() {}\n"}},
		Verification: []domain.CommandSpec{gate},
	}
	if _, err := service.store.Update(started.ID, func(item *domain.Session) error {
		item.State = "verified"
		item.Plan = &plan
		item.LastRequestID = plan.RequestID
		item.PendingHostChanges = []domain.PendingHostChange{{
			Plan:      plan,
			Execution: domain.ExecutionResult{PlanID: plan.PlanID, Success: true, CompletedAt: time.Now().UTC()},
			// The gate already passed in Protected verification against this
			// same candidate — that is what makes the host re-run corroboration
			// rather than the only verdict.
			VerifiedAt: time.Now().UTC(), IntegrationBranch: "whx/req_gate",
		}}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	applied, applyErr := service.ApplyToHost(context.Background(), started.ID)
	return service, host, applied, applyErr
}

func TestApplyAttributesHostTypeScriptVerification(t *testing.T) {
	for _, regression := range []bool{false, true} {
		name := "existing diagnostics remain a warning"
		if regression {
			name = "new details under the same header roll back the merge"
		}
		t.Run(name, func(t *testing.T) {
			bin := t.TempDir()
			t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
			candidateDetail := "Existing type detail"
			if regression {
				candidateDetail = "New type detail"
			}
			node := `#!/bin/sh
line=18
detail="Existing type detail"
if grep -q 'func main()' app.go; then
	line=42
	detail=` + shellQuote(candidateDetail) + `
fi
printf 'src/App.tsx(%s,7): error TS2769: No overload matches this call.\n  %s\n' "$line" "$detail"
exit 2
`
			if err := os.WriteFile(filepath.Join(bin, "node"), []byte(node), 0o700); err != nil {
				t.Fatal(err)
			}
			service, host, item, err := applyWithHostVerification(t, domain.CommandSpec{
				Argv: []string{"node", "node_modules/typescript/bin/tsc", "-p", "tsconfig.app.json", "--noEmit"},
				Cwd:  ".", TimeoutSeconds: 30, ExpectedExitCodes: []int{0},
			})
			content, readErr := os.ReadFile(filepath.Join(host, "app.go"))
			if readErr != nil {
				t.Fatal(readErr)
			}
			if regression {
				if err == nil || !strings.Contains(err.Error(), "New type detail") || strings.Contains(string(content), "func main()") {
					t.Fatalf("unattributed regression or missing rollback: %v, %s", err, content)
				}
				execution := applyRepairExecution(&domain.ExecutionResult{PlanID: "workflow_plan"}, err)
				if execution.PlanID != "plan_gate" || len(execution.Commands) != 1 || execution.Commands[0].ExitCode != 2 {
					t.Fatalf("repair lost the actual failed plan or command: %+v", execution)
				}
				return
			}
			if err != nil || item.State != "applied" || !strings.Contains(string(content), "func main()") {
				t.Fatalf("baseline diagnostics blocked integration: %v, %s, %s", err, item.State, content)
			}
			for _, event := range service.bus.History(item.ID) {
				if event.Type == "integration.verification_baseline_unchanged" && event.Data["target"] == "host" {
					return
				}
			}
			t.Fatal("missing audit warning for the preserved diagnostics")
		})
	}
}
