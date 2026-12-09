package filelease

import (
	"context"
	"path/filepath"
	"testing"
	"time"
)

func TestOwnershipWaitsAndReleasesAfterHandover(t *testing.T) {
	path := filepath.Join(t.TempDir(), "application.sqlite")
	first, err := Acquire(t.Context(), path, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer first.Release()
	waiting := make(chan struct{})
	result := make(chan *Lease, 1)
	fail := make(chan error, 1)
	ctx, cancel := context.WithTimeout(t.Context(), 3*time.Second)
	defer cancel()
	go func() {
		next, err := Acquire(ctx, path, func() { close(waiting) }, nil)
		if err != nil {
			fail <- err
		} else {
			result <- next
		}
	}()
	<-waiting
	select {
	case <-result:
		t.Fatal("two owners acquired one database")
	default:
	}
	if err = first.Drain(ctx); err != nil {
		t.Fatal(err)
	}
	first.Release()
	select {
	case next := <-result:
		next.Release()
	case err := <-fail:
		t.Fatal(err)
	case <-ctx.Done():
		t.Fatal("ownership was not transferred")
	}
}
func TestCancelledStandbyNeverBecomesOwner(t *testing.T) {
	path := filepath.Join(t.TempDir(), "application.sqlite")
	first, err := Acquire(t.Context(), path, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer first.Release()
	ctx, cancel := context.WithTimeout(t.Context(), 100*time.Millisecond)
	defer cancel()
	if next, err := Acquire(ctx, path, nil, nil); err == nil {
		next.Release()
		t.Fatal("cancelled waiter acquired ownership")
	}
}
