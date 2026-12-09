package executionqueue

import (
	"context"
	"testing"
	"time"
)

func TestSetCapacityAdmitsAlreadyWaitingPlans(t *testing.T) {
	queue := New()
	queue.SetCapacity(1)
	first, err := queue.Acquire(context.Background(), "/p", "s1")
	if err != nil {
		t.Fatal(err)
	}
	admitted := make(chan struct{})
	go func() {
		ticket, acquireErr := queue.Acquire(context.Background(), "/p", "s2")
		if acquireErr == nil {
			defer ticket.Release()
			close(admitted)
		}
	}()
	select {
	case <-admitted:
		t.Fatal("the second plan must wait while capacity is one")
	case <-time.After(50 * time.Millisecond):
	}
	// Raising capacity must benefit a plan that is ALREADY waiting, not only
	// plans submitted afterwards.
	queue.SetCapacity(2)
	select {
	case <-admitted:
	case <-time.After(2 * time.Second):
		t.Fatal("raising capacity did not admit the waiting plan")
	}
	first.Release()
}

func TestLoweredCapacityDoesNotInterruptRunningWorkAndDrains(t *testing.T) {
	queue := New()
	queue.SetCapacity(2)
	first, err := queue.Acquire(context.Background(), "/p", "s1")
	if err != nil {
		t.Fatal(err)
	}
	second, err := queue.Acquire(context.Background(), "/p", "s2")
	if err != nil {
		t.Fatal(err)
	}
	// Both are already running; lowering the limit must not interrupt either.
	queue.SetCapacity(1)
	admitted := make(chan struct{})
	go func() {
		ticket, acquireErr := queue.Acquire(context.Background(), "/p", "s3")
		if acquireErr == nil {
			defer ticket.Release()
			close(admitted)
		}
	}()
	first.Release()
	// One slot freed, but the project is still at the new limit of one.
	select {
	case <-admitted:
		t.Fatal("admitted a plan while the project was still over capacity")
	case <-time.After(50 * time.Millisecond):
	}
	second.Release()
	select {
	case <-admitted:
	case <-time.After(2 * time.Second):
		t.Fatal("queue did not drain after returning under capacity")
	}
}

func TestSetCapacityClampsToSupportedRange(t *testing.T) {
	queue := New()
	if applied := queue.SetCapacity(0); applied != 1 {
		t.Fatalf("expected a floor of 1, got %d", applied)
	}
	if applied := queue.SetCapacity(9999); applied != MaxCapacity {
		t.Fatalf("expected clamping to %d, got %d", MaxCapacity, applied)
	}
}
