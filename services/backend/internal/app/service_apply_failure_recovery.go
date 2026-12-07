package app

import (
	"context"
	"errors"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/selfevolution/buildhost"
)

// plannerRepairableApplyError is the closed authority marker that permits a
// host-Apply failure to consume another planner round.
type plannerRepairableApplyError struct{ cause error }

func (e *plannerRepairableApplyError) Error() string { return e.cause.Error() }
func (e *plannerRepairableApplyError) Unwrap() error { return e.cause }

// localApplyRecoveryError overrides a nested candidate-defect marker when the
// integration engine itself could not finish rollback/recovery. A planner may
// repair source, but it cannot repair Wharnex's transaction or Git machinery.
type localApplyRecoveryError struct{ cause error }

func (e *localApplyRecoveryError) Error() string { return e.cause.Error() }
func (e *localApplyRecoveryError) Unwrap() error { return e.cause }

func localApplyRecoveryFailure(cause error) error {
	if cause == nil {
		return nil
	}
	var local *localApplyRecoveryError
	if errors.As(cause, &local) {
		return cause
	}
	return &localApplyRecoveryError{cause: cause}
}

func plannerRepairableApplyFailure(cause error) error {
	if cause == nil {
		return nil
	}
	var marked *plannerRepairableApplyError
	if errors.As(cause, &marked) {
		return cause
	}
	return &plannerRepairableApplyError{cause: cause}
}

func isPlannerRepairableApplyFailure(cause error) bool {
	var local *localApplyRecoveryError
	if errors.As(cause, &local) {
		return false
	}
	var marked *plannerRepairableApplyError
	return errors.As(cause, &marked)
}

// TriggerApplyFailureRepair either opens the bounded source-repair path or
// projects a known local blocker onto the retained candidate. Projecting the
// blocker is what makes its dedicated Attention action reachable without
// pretending a verified candidate failed sandbox verification.
func (s *Service) TriggerApplyFailureRepair(ctx context.Context, sessionID string, cause error) (domain.Session, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return item, err
	}
	if !isPlannerRepairableApplyFailure(cause) {
		kind := classifyApplyRecoveryFailure(cause)
		if kind != "" {
			item, err = s.store.Update(sessionID, func(current *domain.Session) error {
				current.FailureKind = kind
				current.LastRepairError = truncateRepairText(cause.Error(), 12000)
				return nil
			})
			if err != nil {
				return item, err
			}
		}
		planID := ""
		if item.LastExecution != nil {
			planID = item.LastExecution.PlanID
		}
		s.bus.Publish(sessionID, "automation.local_recovery_retained", map[string]any{
			"error": cause.Error(), "failure_kind": kind, "plan_id": planID,
		})
		return item, nil
	}
	if execution := applyRepairExecution(item.LastExecution, cause); execution != nil {
		repaired, repairErr := s.prepareRepairRequest(ctx, sessionID, *execution, cause)
		if repairErr == nil {
			return repaired, nil
		}
		s.bus.Publish(sessionID, "repair.prepare_failed", map[string]any{"error": repairErr.Error()})
	}
	return item, nil
}

func classifyApplyRecoveryFailure(cause error) string {
	if errors.Is(cause, errHostVerificationDependencyNetwork) {
		return domain.FailureKindHostBuildDependencyNetwork
	}
	var artifacts *buildhost.ArtifactAccessError
	if errors.As(cause, &artifacts) {
		return domain.FailureKindSelfEvolutionArtifacts
	}
	return classifyExecutionFailure(cause)
}

// recordHostApplyFailure records the remedy while preserving the candidate and its state.
func (s *Service) recordHostApplyFailure(sessionID, planID string, failure error, rolledBackPatches int) (domain.Session, error) {
	kind := classifyApplyRecoveryFailure(failure)
	updated, err := s.store.Update(sessionID, func(current *domain.Session) error {
		current.LastRepairError = failure.Error()
		current.FailureKind = kind
		return nil
	})
	s.bus.Publish(sessionID, "host.apply_failed", map[string]any{
		"plan_id": planID, "error": failure.Error(),
		"rolled_back_patch_count": rolledBackPatches, "failure_kind": kind,
	})
	return updated, err
}

func (s *Service) projectAutomaticApplyFailure(ctx context.Context, sessionID string, result *BundleSubmission, cause error) {
	recovered, err := s.TriggerApplyFailureRepair(ctx, sessionID, cause)
	if err != nil {
		return
	}
	result.Session = recovered
	result.RepairPrepared = recovered.State == "repair_pending" && recovered.LastManualPrompt != ""
}

// reconcileStrandedHostApplies finds sessions whose sandbox verification
// already succeeded and durably authorized host integration, but whose
// candidate never reached the host — e.g. the backend exited between
// recording "verified" and running the automatic Apply that follows it in
// the same call. Such a session carries no InterruptedExecution marker: the
// execution itself finished successfully, so nothing else on startup
// recognizes it as needing to resume, and the protocol forbids ever asking
// for a second host-apply approval, so without this it would wait forever.
//
// The pass scans the store's resident view and hydrates nothing it does not
// act on. Every field it reads — state, plan, last execution, pending and
// applied changes, request lineages, hold and conflict markers — is kept by the
// slim scan view (residency.Slim drops only manifest files, request knowledge,
// support artifacts and baseline snapshots). Hydrating every session here made
// each backend start decode the whole session history from PostgreSQL before
// it could serve: 50 s of a 55 s start with ~2k sessions on 2026-12-04.
func (s *Service) reconcileStrandedHostApplies() {
	for _, item := range s.store.List() {
		if appliedEvidenceMissing(item) {
			s.repairAppliedEvidence(item)
			if refreshed, err := s.store.Get(item.ID); err == nil {
				item = refreshed
			}
		}
		s.resolveRecoveredAppliedExecutionFailures(item)
		if !strandedHostApply(item) {
			continue
		}
		sessionID := item.ID
		s.bus.Publish(sessionID, "integration.startup_reconcile_started", map[string]any{"plan_count": len(hostApplicablePendingChanges(pendingHostChanges(item)))})
		go func() {
			if _, err := s.applyToHostWithLocalRetry(context.Background(), sessionID); err != nil {
				s.bus.Publish(sessionID, "integration.startup_reconcile_failed", map[string]any{"error": err.Error()})
				// A reconciled Apply follows the same recovery contract as a
				// foreground Apply. Without this, a source defect discovered by a
				// post-restart host build is rolled back but left as a forever
				// "verified" candidate; infrastructure errors are classified by
				// TriggerApplyFailureRepair and retain their dedicated remedy.
				if _, repairErr := s.TriggerApplyFailureRepair(context.Background(), sessionID, err); repairErr != nil {
					s.bus.Publish(sessionID, "repair.prepare_failed", map[string]any{"error": repairErr.Error(), "source": "startup_apply_reconcile"})
				}
			}
		}()
	}
}

// strandedHostApply reports whether a session's verified candidate is stuck
// with nothing left to finish it. Sandbox verification only reaches "verified"
// after passing the Policy/approval gate that Execute enforces before it ever
// runs a command, so a verified candidate here already carries the informed
// execution consent that authorizes host integration; it is never a second
// approval decision.
func strandedHostApply(item domain.Session) bool {
	if item.ExecutionMode != domain.ExecutionModeProtected {
		return false
	}
	if item.State != "verified" || item.InterruptedExecution != nil || item.FailureKind == domain.FailureKindHostBuildDependencyNetwork {
		return false
	}
	if item.Plan != nil && planExecutionHeld(item, item.Plan.PlanID) {
		return false
	}
	if pendingHostResolutionBlocked(item) {
		return false
	}
	return len(hostApplicablePendingChanges(pendingHostChanges(item))) > 0
}
