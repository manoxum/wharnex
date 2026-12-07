package app

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox"
)

// A host build that failed reaching the module proxy says nothing about the
// candidate: the same bytes build once the network answers. Sending it to a
// planner spends a round rewriting the one thing that cannot be the cause.
func TestHostBuildNetworkFaultIsInfrastructureNotACandidateDefect(t *testing.T) {
	cause := errors.New(`self-evolution host build failed: exit status 2
[deps] backend: metadata changed or module cache incomplete; hydrating Go module cache
go: github.com/jackc/pgpassfile@v1.0.0: Get "https://proxy.golang.org/github.com/jackc/pgpassfile/@v/v1.0.0.mod": dial tcp: lookup proxy.golang.org on 127.0.0.11:53: server misbehaving
make: *** [Makefile:122: build-stage] Error 2`)
	if got := classifyExecutionFailure(cause); got != domain.FailureKindHostBuildDependencyNetwork {
		t.Fatalf("classifyExecutionFailure()=%q want %q", got, domain.FailureKindHostBuildDependencyNetwork)
	}
}

func TestDependencyNetworkDiagnosticRecognizesRealFetchFailures(t *testing.T) {
	for _, diagnostic := range []string{
		`go: golang.org/x/net@v0.1.0: Get "https://proxy.golang.org/...": dial tcp: i/o timeout`,
		"npm error network request to https://registry.npmjs.org/vite failed, reason: ECONNRESET",
		"[deps] backend: hydrating Go module cache\ngo: module lookup failed: no such host",
	} {
		if !isDependencyNetworkDiagnostic(diagnostic) {
			t.Fatalf("real dependency fetch failure not recognized: %q", diagnostic)
		}
	}
}

// The markers must not claim a project's own failure. A suite that exercises a
// refused connection is a source result, and retrying the Apply would only
// reproduce it while hiding a genuine regression behind an infrastructure
// label.
func TestDependencyNetworkDiagnosticIgnoresProjectOwnedNetworkFailures(t *testing.T) {
	for _, diagnostic := range []string{
		"--- FAIL: TestDialsUpstream\n    client_test.go:42: dial tcp 127.0.0.1:9999: connection refused",
		"self-evolution host build failed: exit status 1\nsrc/app.tsx(12,3): error TS2741: Property 'onBindPath' is missing",
		"make: *** [Makefile:168: frontend-check] Error 127",
	} {
		if isDependencyNetworkDiagnostic(diagnostic) {
			t.Fatalf("project-owned failure misread as a dependency network fault: %q", diagnostic)
		}
	}
}

func TestVerificationInfrastructureErrorBlocksBaselineEquivalence(t *testing.T) {
	for _, result := range []domain.CommandResult{
		{ExitCode: 127, Stderr: `exec: "pnpm": executable file not found in $PATH`},
		{ExitCode: 1, Stderr: `Error when performing the request to https://registry.npmjs.org/pnpm/latest: getaddrinfo EAI_AGAIN registry.npmjs.org`},
	} {
		err := verificationInfrastructureError(result)
		if err == nil {
			t.Fatalf("infrastructure failure was eligible for baseline comparison: %+v", result)
		}
		if result.ExitCode == 127 && !errors.Is(err, sandbox.ErrSandboxToolUnavailable) {
			t.Fatalf("missing executable classified as %v", err)
		}
		if result.ExitCode == 1 && !errors.Is(err, sandbox.ErrNodeDependencyAcquisition) {
			t.Fatalf("registry outage classified as %v", err)
		}
	}
}

func TestPrismaHostApplyRetainsCandidateAndRetriesVerificationLocally(t *testing.T) {
	const diagnostic = "Loaded Prisma config from prisma.config.ts.\n\nError: request to https://binaries.prisma.sh/all_commits/3c6e192761c0362d496ed980de936e2f3cebcd3a/linux-musl-openssl-3.0.x/schema-engine.gz.sha256 failed, reason: \n"
	gate := writeFailingGate(t, diagnostic, 1)
	service, host, item, cause := applyWithPostMergeGate(t, gate, 1)
	if !canRetryHostApplyNetwork(cause) || isPlannerRepairableApplyFailure(cause) {
		t.Fatalf("Prisma fetch must go through local recovery, got %v", cause)
	}
	if canRetryHostApplyNetwork(localApplyRecoveryFailure(cause)) {
		t.Fatal("Apply must not be retried after a failed rollback")
	}
	backoff := hostApplyNetworkBackoff
	hostApplyNetworkBackoff = time.Millisecond
	t.Cleanup(func() { hostApplyNetworkBackoff = backoff })
	ctx := context.Background()
	_, exhausted := service.applyToHostWithLocalRetry(ctx, item.ID)
	if !canRetryHostApplyNetwork(exhausted) {
		t.Fatalf("expected dependency failure after retries, got %v", exhausted)
	}
	retained, err := service.TriggerApplyFailureRepair(ctx, item.ID, exhausted)
	if err != nil || retained.State != "verified" || retained.FailureKind != domain.FailureKindHostBuildDependencyNetwork ||
		len(retained.PendingHostChanges) != 1 || retained.RepairAttempt != 0 || retained.LastManualPrompt != "" {
		t.Fatalf("expected local recovery of the retained candidate, state=%q kind=%q pending=%d err=%v", retained.State, retained.FailureKind, len(retained.PendingHostChanges), err)
	}
	if strandedHostApply(retained) {
		t.Fatal("a retained network failure must wait for explicit retry after the retry budget is spent")
	}
	retries := 0
	for _, event := range service.bus.History(item.ID) {
		if event.Type == "integration.network_retry" {
			retries++
		}
	}
	if retries != hostApplyNetworkRetries {
		t.Fatalf("host retry count = %d, want %d", retries, hostApplyNetworkRetries)
	}
	reverted, err := os.ReadFile(filepath.Join(host, "app.go"))
	if err != nil || string(reverted) != "package main\n" {
		t.Fatalf("host must remain at its pre-merge content, got %q, %v", reverted, err)
	}
	if err := os.WriteFile(gate, []byte("#!/bin/sh\nprintf '%s\\n' 'src/app.ts(1,1): error TS2322: invalid type' >&2\nexit 2\n"), 0o700); err != nil {
		t.Fatal(err)
	}
	if _, err := service.ApplyToHost(ctx, item.ID); !isPlannerRepairableApplyFailure(err) || canRetryHostApplyNetwork(err) {
		t.Fatalf("the next source failure must keep its own attribution, got %v", err)
	}
	if latest, err := service.store.Get(item.ID); err != nil || latest.FailureKind != "" {
		t.Fatalf("stale network attribution survived a source failure, kind=%q err=%v", latest.FailureKind, err)
	}
	if err := os.WriteFile(gate, []byte("#!/bin/sh\nexit 0\n"), 0o700); err != nil {
		t.Fatal(err)
	}
	applied, err := service.ApplyToHost(ctx, item.ID)
	if err != nil || applied.State != "applied" || len(applied.PendingHostChanges) != 0 || applied.FailureKind != "" {
		t.Fatalf("the same candidate must apply when its host verification passes, state=%q kind=%q err=%v", applied.State, applied.FailureKind, err)
	}
}
