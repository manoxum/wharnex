package app

import (
	"errors"
	"log"
	"reflect"
	"sync"
	"time"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/selfevolution"
)

// errSessionUnchanged aborts a store update whose projection changed nothing,
// so the session is neither rewritten nor announced again.
var errSessionUnchanged = errors.New("session projection unchanged")

// updateSessionIfChanged applies fn and persists only when it changed the
// session. Self-evolution status is reconciled on every session read; without
// this guard each read rewrote the whole session row and appended another
// batch_state/status_reconciled event — 1008 of them for one stuck activation.
//
// fn is first tried on the session's scan view (what Store.List holds), and
// the whole session is loaded only when that would change something: every
// startup reconciles the last activation status, and loading a large session
// whole just to find it already reconciled cost a fifth of a second on the
// path of each activation. fn must therefore decide from, and change, only
// fields the scan view keeps: everything but the context file list, request
// knowledge, support artifacts and baseline snapshots. For an unchanged
// session the returned value may be that scan view.
func (s *Service) updateSessionIfChanged(id string, fn func(*domain.Session) error) (domain.Session, bool, error) {
	if scanned, ok := s.scannedSession(id); ok {
		preview := scanned
		if err := fn(&preview); err == nil && reflect.DeepEqual(scanned, preview) {
			return scanned, false, nil
		}
	}
	var unchanged domain.Session
	updated, err := s.store.Update(id, func(current *domain.Session) error {
		before := *current
		if err := fn(current); err != nil {
			return err
		}
		if reflect.DeepEqual(before, *current) {
			// The session as read under the store's lock: reading it again
			// would load a whole (possibly large) session a second time.
			unchanged = before
			return errSessionUnchanged
		}
		return nil
	})
	if errors.Is(err, errSessionUnchanged) {
		return unchanged, false, nil
	}
	return updated, err == nil, err
}

// runStartupRecovery runs the passes that walk every session before the
// backend serves; each is timed, so a slow start names its slow pass. They
// sit on the path of every activation, so the orphaned-branch sweep (Git
// children only, reading just pending candidates and archive marks) overlaps
// the self-evolution status pass; resuming stranded applies waits for both.
func runStartupRecovery(s *Service) {
	timed := func(name string, run func()) {
		began := time.Now()
		run()
		log.Printf("startup:   recovery %s took %s", name, time.Since(began).Round(time.Millisecond))
	}
	timed("baseline concurrency", s.normalizeBaselineConcurrencySessions)
	timed("self-evolution sessions", s.normalizeSelfEvolutionSessions)
	timed("knowledge review sessions", s.normalizeKnowledgeReviewSessions)
	timed("orphaned manual requests", s.normalizeOrphanedManualRequests)
	timed("failure kinds", s.normalizeFailureKinds)
	timed("pending host changes", s.normalizePendingHostChanges)
	var sweep sync.WaitGroup
	sweep.Add(1)
	go func() {
		defer sweep.Done()
		timed("orphaned integration branches", s.reconcileOrphanedIntegrationBranches)
	}()
	timed("self-evolution status", s.reconcileSelfEvolutionStatus)
	sweep.Wait()
	timed("stranded applies", s.reconcileStrandedHostApplies)
}

// reconcileAbandonedActivation surfaces a dead activation supervisor as the
// retryable restart_failed phase before the status is projected onto sessions.
func (s *Service) reconcileAbandonedActivation() {
	status, changed, err := s.selfEvolution.ReconcileAbandonedActivation(time.Now().UTC(), supervisorProbe.running)
	if err != nil || !changed {
		return
	}
	s.bus.Publish(status.SessionID, "self_evolution.activation_abandoned", map[string]any{
		"plan_id": status.PlanID, "transaction": status.Transaction, "detail": status.Detail,
	})
}

// cachedSupervisorProbe keeps a still-running but slow supervisor from costing
// one docker inspect per session read.
type cachedSupervisorProbe struct {
	mu    sync.Mutex
	key   string
	at    time.Time
	alive bool
	known bool
	probe selfevolution.SupervisorProbe
}

var supervisorProbe = &cachedSupervisorProbe{probe: selfevolution.DockerSupervisorProbe}

func (c *cachedSupervisorProbe) running(transaction string) (bool, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.key == transaction && time.Since(c.at) < 30*time.Second {
		return c.alive, c.known
	}
	c.alive, c.known = c.probe(transaction)
	c.key, c.at = transaction, time.Now()
	return c.alive, c.known
}

// A failed host build can leave an older session claiming restart_pending
// even though its verified candidate was never applied. Once the active
// transaction has restarted or aborted, keep that candidate available for
// Apply and preserve the original failure evidence.
func (s *Service) reconcileUnappliedRestartConfirmations(status selfevolution.Status) {
	if status.Phase != "restarted" && status.Phase != "aborted" {
		return
	}
	for _, candidate := range s.store.List() {
		if !s.unappliedRestartConfirmation(candidate) {
			continue
		}
		_, changed, err := s.updateSessionIfChanged(candidate.ID, func(current *domain.Session) error {
			if !s.unappliedRestartConfirmation(*current) {
				return nil
			}
			current.State = "verified"
			current.SelfEvolutionActivation = ""
			current.SelfEvolutionImpacts = nil
			return nil
		})
		if err == nil && changed {
			s.bus.Publish(candidate.ID, "self_evolution.unapplied_confirmation_recovered", map[string]any{
				"reason": "no host apply evidence or pending restart transaction; verified candidate retained",
			})
		}
	}
}

func (s *Service) unappliedRestartConfirmation(item domain.Session) bool {
	if !s.isSelfEvolution(item) || !item.LastHostAppliedAt.IsZero() || len(item.PendingHostChanges) == 0 {
		return false
	}
	return item.SelfEvolutionActivation == "restart_pending" || item.SelfEvolutionActivation == "restart_scheduled"
}

// scannedSession returns one session's scan view without loading it whole.
func (s *Service) scannedSession(id string) (domain.Session, bool) {
	for _, item := range s.store.List() {
		if item.ID == id {
			return item, true
		}
	}
	return domain.Session{}, false
}
