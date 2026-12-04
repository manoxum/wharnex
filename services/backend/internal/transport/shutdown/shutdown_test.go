package shutdown

import (
	"testing"
	"time"
)

func closedWithin(t *testing.T, ch <-chan struct{}, what string) {
	t.Helper()
	select {
	case <-ch:
	case <-time.After(time.Second):
		t.Fatalf("%s did not close", what)
	}
}

func TestEitherEndsWithTheStreamOrWithDraining(t *testing.T) {
	ResetForTest()
	stream := make(chan struct{})
	merged := Either(stream)
	select {
	case <-merged:
		t.Fatal("merged closed before either source")
	case <-time.After(20 * time.Millisecond):
	}
	close(stream)
	closedWithin(t, merged, "stream end")

	pending := Either(make(chan struct{}))
	Begin()
	Begin() // idempotent
	closedWithin(t, pending, "draining")
	closedWithin(t, Either(make(chan struct{})), "a stream opened while draining")
}
