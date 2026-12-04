package leadership_test

import (
	"context"
	"os"
	"sync/atomic"
	"testing"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"

	"kernl.local/harness/backend/internal/transport/leadership"
)

// The replacement waits while the owner serves, learns when it starts
// draining, and owns the runtime only after the owner has gone.
func TestStandbyTakesOverOnlyAfterTheOwnerLeaves(t *testing.T) {
	databaseURL := os.Getenv("WHARNESS_TEST_DATABASE_URL") // Existing test compatibility boundary.
	if databaseURL == "" {
		t.Skip("WHARNESS_TEST_DATABASE_URL is not configured")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	owner, err := leadership.Acquire(ctx, databaseURL, leadership.Hooks{Standby: func() { t.Error("a cold start must not wait") }})
	if err != nil {
		t.Fatal(err)
	}
	alone := time.Now()
	if err := owner.Drain(ctx); err != nil || time.Since(alone) > time.Second {
		t.Fatalf("drain without a standby must return within its bound: %v after %s", err, time.Since(alone))
	}
	owner.Release()
	if owner, err = leadership.Acquire(ctx, databaseURL, leadership.Hooks{}); err != nil {
		t.Fatal(err)
	}
	var standby, handover atomic.Int64
	acquired := make(chan *leadership.Lease, 1)
	began := time.Now()
	go func() {
		lease, err := leadership.Acquire(ctx, databaseURL, leadership.Hooks{
			Standby:  func() { standby.Store(time.Since(began).Nanoseconds()) },
			Handover: func() { handover.Store(time.Since(began).Nanoseconds()) },
		})
		if err != nil {
			t.Error(err)
		}
		acquired <- lease
	}()
	time.Sleep(300 * time.Millisecond)
	if standby.Load() == 0 || handover.Load() != 0 || len(acquired) != 0 {
		t.Fatalf("replacement must wait in standby while the owner serves: standby=%d handover=%d", standby.Load(), handover.Load())
	}
	drained := time.Since(began)
	if err := owner.Drain(ctx); err != nil {
		t.Fatal(err)
	}
	// Drain returns only once the standby has taken over accepting connections.
	if at := time.Duration(handover.Load()); at == 0 || at < drained || at > drained+200*time.Millisecond {
		t.Fatalf("drain returned before the standby observed the handover: drained at %s, observed at %s", drained, at)
	}
	if len(acquired) != 0 {
		t.Fatal("replacement owned the runtime while the old owner was still finishing")
	}
	left := time.Now()
	owner.Release()
	select {
	case lease := <-acquired:
		if waited := time.Since(left); waited > 200*time.Millisecond {
			t.Fatalf("takeover took %s after the owner left", waited)
		}
		lease.Release()
	case <-time.After(2 * time.Second):
		t.Fatal("replacement never took over")
	}
}
