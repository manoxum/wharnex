package readcache

import (
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestConcurrentReadersShareOneComputation(t *testing.T) {
	cache := New(time.Minute)
	var calls atomic.Int32
	release := make(chan struct{})
	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			value, _ := cache.Do(Key("s", ""), func() (any, error) { calls.Add(1); <-release; return 7, nil })
			if value != 7 {
				t.Errorf("value = %v", value)
			}
		}()
	}
	time.Sleep(50 * time.Millisecond)
	close(release)
	wg.Wait()
	if calls.Load() != 1 {
		t.Fatalf("computations = %d, want 1", calls.Load())
	}
}

func TestFreshValueIsReusedUntilTTLOrInvalidation(t *testing.T) {
	cache := New(time.Second)
	now := time.Unix(0, 0)
	cache.now = func() time.Time { return now }
	calls := 0
	read := func() any {
		v, _ := cache.Do(Key("s", "r"), func() (any, error) { calls++; return calls, nil })
		return v
	}
	read()
	read()
	if calls != 1 {
		t.Fatalf("calls = %d before expiry", calls)
	}
	now = now.Add(2 * time.Second)
	read()
	if calls != 2 {
		t.Fatalf("expired entry must be recomputed, calls = %d", calls)
	}
	cache.Invalidate("s")
	read()
	if calls != 3 {
		t.Fatalf("invalidated entry must be recomputed, calls = %d", calls)
	}
}

func TestInvalidationDuringComputationIsNotStored(t *testing.T) {
	cache := New(time.Minute)
	started, release := make(chan struct{}), make(chan struct{})
	done := make(chan struct{})
	go func() {
		cache.Do(Key("s", ""), func() (any, error) { close(started); <-release; return "old", nil })
		close(done)
	}()
	<-started
	cache.Invalidate("s")
	close(release)
	<-done
	value, _ := cache.Do(Key("s", ""), func() (any, error) { return "new", nil })
	if value != "new" {
		t.Fatalf("a value computed across an invalidation must not be served, got %v", value)
	}
}

func TestErrorsAreNotCachedAndScopesAreIndependent(t *testing.T) {
	cache := New(time.Minute)
	calls := 0
	for i := 0; i < 2; i++ {
		cache.Do(Key("a", ""), func() (any, error) { calls++; return nil, errors.New("x") })
	}
	if calls != 2 {
		t.Fatalf("errors must not be cached, calls = %d", calls)
	}
	cache.Do(Key("b", ""), func() (any, error) { return 1, nil })
	cache.Invalidate("a")
	n := 0
	cache.Do(Key("b", ""), func() (any, error) { n++; return 2, nil })
	if n != 0 {
		t.Fatal("invalidating one scope must not drop another")
	}
}
