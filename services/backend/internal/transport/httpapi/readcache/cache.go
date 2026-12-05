// Package readcache coalesces expensive, frequently polled read snapshots.
//
// The Desktop re-reads the Git overview from several surfaces at once and again
// on every change event, and each read spawns a dozen Git processes per
// repository. Concurrent and near-simultaneous reads of one scope share a
// single computation; any mutation or observed change of the scope drops it,
// so a caller that reads after a change never receives a stale value.
package readcache

import (
	"strings"
	"sync"
	"time"
)

type entry struct {
	value   any
	err     error
	at      time.Time
	pending chan struct{}
	gen     uint64
}

// Cache is keyed by "<scope>\x00<detail>"; Invalidate drops a whole scope.
type Cache struct {
	mu      sync.Mutex
	ttl     time.Duration
	now     func() time.Time
	entries map[string]*entry
	gens    map[string]uint64
}

func New(ttl time.Duration) *Cache {
	return &Cache{ttl: ttl, now: time.Now, entries: map[string]*entry{}, gens: map[string]uint64{}}
}

// Key builds the cache key for a scope and detail.
func Key(scope, detail string) string { return scope + "\x00" + detail }

func scopeOf(key string) string {
	scope, _, _ := strings.Cut(key, "\x00")
	return scope
}

// Do returns the fresh cached value for key, joins a computation already in
// flight, or runs compute. A result is stored only if its scope was not
// invalidated while computing, because it may then describe the old state.
// Errors are shared with joiners but never stored.
func (c *Cache) Do(key string, compute func() (any, error)) (any, error) {
	for {
		c.mu.Lock()
		current := c.entries[key]
		switch {
		case current != nil && current.pending != nil:
			wait := current.pending
			c.mu.Unlock()
			<-wait
			if current.gen == c.generation(scopeOf(key)) {
				return current.value, current.err
			}
			continue
		case current != nil && c.now().Sub(current.at) < c.ttl && current.gen == c.gens[scopeOf(key)]:
			c.mu.Unlock()
			return current.value, current.err
		}
		flight := &entry{pending: make(chan struct{}), gen: c.gens[scopeOf(key)]}
		c.entries[key] = flight
		c.mu.Unlock()

		value, err := compute()

		c.mu.Lock()
		flight.value, flight.err, flight.at = value, err, c.now()
		close(flight.pending)
		flight.pending = nil
		if err != nil || flight.gen != c.gens[scopeOf(key)] {
			if c.entries[key] == flight {
				delete(c.entries, key)
			}
		}
		c.mu.Unlock()
		return value, err
	}
}

func (c *Cache) generation(scope string) uint64 {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.gens[scope]
}

// Invalidate makes every entry of the scope stale, including computations
// that are still running.
func (c *Cache) Invalidate(scope string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.gens[scope]++
	for key := range c.entries {
		if scopeOf(key) == scope && c.entries[key].pending == nil {
			delete(c.entries, key)
		}
	}
}
