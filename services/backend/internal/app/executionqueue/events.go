package executionqueue

import (
	"context"

	"kernl.local/harness/backend/internal/domain"
)

// EventSink keeps queue lifecycle reporting behind the application's audit port.
type EventSink interface {
	Publish(sessionID, eventType string, data map[string]any) domain.Event
}

// AcquireExecution reports the same queued/dequeued lifecycle for one plan.
// Approval and session validity remain orchestration responsibilities.
func (q *Queue) AcquireExecution(ctx context.Context, projectPath, sessionID, planID string, events EventSink) (Ticket, error) {
	ticket, err := q.Acquire(ctx, projectPath, sessionID, func(position int) {
		events.Publish(sessionID, "execution.queued", map[string]any{"plan_id": planID, "position": position})
	})
	if err != nil {
		return Ticket{}, err
	}
	if ticket.Queued() {
		events.Publish(sessionID, "execution.dequeued", map[string]any{"plan_id": planID, "position": ticket.Position()})
	}
	return ticket, nil
}
