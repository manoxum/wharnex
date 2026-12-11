package executionqueue

import (
	"context"

	"testing"
	"time"
)

func TestProjectExecutionQueueIsFIFO(t *testing.T) {
	queue := New()
	queue.SetCapacity(1)
	first, err := queue.Acquire(context.Background(), "/project", "session-1")
	if err != nil {
		t.Fatal(err)
	}
	type acquired struct {
		session string
		ticket  Ticket
	}
	results := make(chan acquired, 2)
	for _, sessionID := range []string{"session-2", "session-3"} {
		go func(id string) {
			ticket, acquireErr := queue.Acquire(context.Background(), "/project", id)
			if acquireErr == nil {
				results <- acquired{id, ticket}
			}
		}(sessionID)
		time.Sleep(10 * time.Millisecond)
	}
	select {
	case result := <-results:
		t.Fatalf("%s bypassed active execution", result.session)
	default:
	}
	first.Release()
	second := <-results
	if second.session != "session-2" {
		t.Fatalf("first waiter = %s, want session-2", second.session)
	}
	second.ticket.Release()
	third := <-results
	if third.session != "session-3" {
		t.Fatalf("second waiter = %s, want session-3", third.session)
	}
	third.ticket.Release()
}

func TestProjectExecutionQueueAllowsDifferentProjects(t *testing.T) {
	queue := New()
	first, err := queue.Acquire(context.Background(), "/project-a", "session-1")
	if err != nil {
		t.Fatal(err)
	}
	defer first.Release()
	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
	defer cancel()
	second, err := queue.Acquire(ctx, "/project-b", "session-2")
	if err != nil {
		t.Fatalf("independent project was blocked: %v", err)
	}
	second.Release()
}

func TestProjectExecutionQueueRemovesCancelledWaiter(t *testing.T) {
	queue := New()
	queue.SetCapacity(1)
	first, err := queue.Acquire(context.Background(), "/project", "session-1")
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { _, acquireErr := queue.Acquire(ctx, "/project", "session-2"); done <- acquireErr }()
	time.Sleep(10 * time.Millisecond)
	cancel()
	if err := <-done; err == nil {
		t.Fatal("cancelled waiter acquired queue")
	}
	first.Release()
	third, err := queue.Acquire(context.Background(), "/project", "session-3")
	if err != nil {
		t.Fatal(err)
	}
	third.Release()
}
