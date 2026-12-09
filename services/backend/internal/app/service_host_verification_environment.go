package app

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"kernl.local/harness/backend/internal/app/hostverification"
	"kernl.local/harness/backend/internal/app/verification"
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryhistory"
)

var errHostVerificationDependencyNetwork = errors.New("host verification could not download a build dependency")

func (s *Service) verifyMergedHost(ctx context.Context, sessionID string, workspace sandbox.Workspace, pending []domain.PendingHostChange, baseline map[int]domain.CommandResult) ([]domain.CommandResult, []unsupportedHostGate, error) {
	var commands []domain.CommandResult
	var unsupported []unsupportedHostGate
	for index, run := range dedupedIntegrationVerifications(pending) {
		planID, command := pending[run.index].Plan.PlanID, run.command
		s.bus.Publish(sessionID, "integration.verification_started", map[string]any{"plan_id": planID, "argv": command.Argv, "target": "host"})
		result, runErr := s.runCommandWithRunner(ctx, sessionID, s.hostRunner, workspace, command, "host")
		if runErr == nil && result.Success {
			commands = append(commands, result)
			s.bus.Publish(sessionID, "integration.verification_completed", map[string]any{"plan_id": planID, "exit_code": result.ExitCode, "target": "host"})
			continue
		}
		diagnostic := commandResultDiagnostic(result)
		if gate, unavailable := classifyUnsupportedHostGate(command, result); runErr == nil && unavailable {
			unsupported = append(unsupported, gate)
			s.bus.Publish(sessionID, "integration.verification_unsupported", gate.Event(planID))
			continue
		}
		commandFailed := runErr == nil
		if commandFailed {
			diagnostic, unchanged := s.attributeHostTypecheck(sessionID, planID, command, baseline[index], result)
			if unchanged {
				continue
			}
			runErr = fmt.Errorf("post-merge verification failed: %s (exit %d): %s", strings.Join(command.Argv, " "), result.ExitCode, diagnostic)
		}
		// Build drivers can put the real errno on stdout while stderr contains
		// only "exit status 1". Both recorded streams are required evidence.
		if blocked := hostverification.FilesystemBlock(result.Stdout + "\n" + result.Stderr); blocked != nil {
			s.bus.Publish(sessionID, "integration.verification_blocked", map[string]any{
				"plan_id": planID, "reason": blocked.Reason, "paths": blocked.Paths, "remedy": blocked.Remedy,
			})
			return commands, unsupported, errors.Join(ErrHostWorkingStateBlocked, blocked, runErr)
		}
		if commandFailed && (hostverification.PrismaEngineFetchFailed(result.Stdout, result.Stderr) || isDependencyNetworkDiagnostic(diagnostic)) {
			return commands, unsupported, errors.Join(errHostVerificationDependencyNetwork, runErr)
		}
		if commandFailed && hostverification.SWCBindingUnavailable(result.Stdout, result.Stderr) {
			return commands, unsupported, localApplyRecoveryFailure(fmt.Errorf(
				"restore the SWC native dependency for the host platform in %s using the project's lockfile: %w", command.Cwd, runErr,
			))
		}
		if !commandFailed || result.ExitCode < 0 {
			return commands, unsupported, localApplyRecoveryFailure(runErr)
		}
		failure := &hostVerificationFailure{cause: wrapHostDependencyState(runErr, diagnostic), planID: planID, command: result}
		return commands, unsupported, plannerRepairableApplyFailure(failure)
	}
	return commands, unsupported, nil
}

type unsupportedHostGate = hostverification.UnsupportedGate

func classifyUnsupportedHostGate(command domain.CommandSpec, result domain.CommandResult) (unsupportedHostGate, bool) {
	return hostverification.ClassifyUnsupportedGate(command, result.ExitCode, commandResultDiagnostic(result))
}

func unsupportedHostGateSummary(gates []unsupportedHostGate) []map[string]any {
	return hostverification.UnsupportedGateSummary(gates)
}

type hostTypecheckBaseline struct {
	head string
	runs map[int]domain.CommandResult
}

func (b hostTypecheckBaseline) at(rollbackHead string) map[int]domain.CommandResult {
	if b.head == "" || b.head != rollbackHead {
		return nil
	}
	return b.runs
}

// Capture only supported compiler gates before the merge, on the same host
// workspace and with the same installed dependencies as post-merge verification.
func (s *Service) captureHostTypecheckBaseline(ctx context.Context, sessionID string, workspace sandbox.Workspace, pending []domain.PendingHostChange) hostTypecheckBaseline {
	var baseline hostTypecheckBaseline
	for index, run := range dedupedIntegrationVerifications(pending) {
		if !hostverification.DirectTypecheck(run.command) {
			continue
		}
		if baseline.runs == nil {
			head, err := repositoryhistory.CurrentHeadSHA(ctx, workspace.Path)
			if err != nil || head == "" {
				return hostTypecheckBaseline{}
			}
			baseline = hostTypecheckBaseline{head: head, runs: make(map[int]domain.CommandResult)}
		}
		probeCtx, cancel := context.WithTimeout(ctx, 90*time.Second)
		result, err := s.runCommandWithRunner(probeCtx, sessionID, s.hostRunner, workspace, run.command, "host-verification-baseline")
		cancel()
		if err == nil && !result.Success && result.ExitCode > 0 {
			baseline.runs[index] = result
		}
	}
	return baseline
}

func (s *Service) attributeHostTypecheck(sessionID, planID string, command domain.CommandSpec, baseline, result domain.CommandResult) (string, bool) {
	if baseline.ExitCode > 0 && baseline.ExitCode == result.ExitCode {
		introduced, existing, comparable := verification.CompareTypeScriptOutput(baseline, result)
		if comparable && len(introduced) == 0 {
			s.bus.Publish(sessionID, "integration.verification_baseline_unchanged", map[string]any{
				"target": "host", "plan_id": planID, "argv": command.Argv, "cwd": command.Cwd,
				"exit_code": result.ExitCode, "diagnostics": existing,
			})
			return "", true
		}
		if comparable && len(existing) > 0 {
			return verification.FormatAttribution(introduced, existing), false
		}
	}
	if result.Stdout != "" && result.Stderr == fmt.Sprintf("exit status %d", result.ExitCode) {
		return result.Stdout, false
	}
	return commandResultDiagnostic(result), false
}

type hostVerificationFailure struct {
	cause   error
	planID  string
	command domain.CommandResult
}

func (e *hostVerificationFailure) Error() string { return e.cause.Error() }
func (e *hostVerificationFailure) Unwrap() error { return e.cause }

func applyRepairExecution(last *domain.ExecutionResult, cause error) *domain.ExecutionResult {
	var hostFailure *hostVerificationFailure
	if !errors.As(cause, &hostFailure) {
		return last
	}
	return &domain.ExecutionResult{
		PlanID: hostFailure.planID, Commands: []domain.CommandResult{hostFailure.command}, Error: cause.Error(),
	}
}
