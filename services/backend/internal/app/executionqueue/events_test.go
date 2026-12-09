package executionqueue

import (
	"context"
	"errors"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/domain"
)

type queueEvent struct {
	session, kind string
	data          map[string]any
}

type eventRecorder struct{ events chan queueEvent }

func (r eventRecorder) Publish(session, kind string, data map[string]any) domain.Event {
	r.events <- queueEvent{session, kind, data}
	return domain.Event{}
}

func receiveEvent(t *testing.T, events <-chan queueEvent, kind string) {
	t.Helper()
	select {
	case event := <-events:
		if event.session != "chat" || event.kind != kind || len(event.data) != 2 || event.data["plan_id"] != "plan" || event.data["position"] != 1 {
			t.Fatalf("queue event = %#v, want correlated %s for plan at position 1", event, kind)
		}
	case <-time.After(time.Second):
		t.Fatalf("missing %s event", kind)
	}
}

func TestExecutionEventsRetainCorrelationAndCancellationNeverReportsDequeued(t *testing.T) {
	for _, cancelled := range []bool{false, true} {
		name := "admitted"
		if cancelled {
			name = "cancelled"
		}
		t.Run(name, func(t *testing.T) {
			queue := New()
			queue.SetCapacity(1)
			blocker, err := queue.Acquire(context.Background(), "/project", "blocker")
			if err != nil {
				t.Fatal(err)
			}
			defer blocker.Release()
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			events := eventRecorder{make(chan queueEvent, 2)}
			result := make(chan error, 1)
			go func() {
				ticket, err := queue.AcquireExecution(ctx, "/project", "chat", "plan", events)
				ticket.Release()
				result <- err
			}()
			receiveEvent(t, events.events, "execution.queued")
			if queue.Waiting("/project/.") != 1 {
				t.Fatal("canonical project did not expose its queued plan")
			}
			if cancelled {
				cancel()
			} else {
				blocker.Release()
				receiveEvent(t, events.events, "execution.dequeued")
			}
			select {
			case err := <-result:
				if cancelled && !errors.Is(err, context.Canceled) || !cancelled && err != nil {
					t.Fatalf("admission result = %v, cancelled = %v", err, cancelled)
				}
			case <-time.After(time.Second):
				t.Fatal("admission did not settle")
			}
			if queue.Waiting("/project") != 0 {
				t.Fatal("settled plan remains in the queue")
			}
			select {
			case event := <-events.events:
				t.Fatalf("unexpected extra event: %#v", event)
			default:
			}
		})
	}
}
