package gitlive

import (
	"context"
	"sync"
	"time"
)

type Sampler func(context.Context, string) (map[string][32]byte, error)

// Hub runs one Git observer per project, regardless of how many session
// streams or Desktop windows are currently showing it.
//
// Each sample spawns several Git processes per repository, so an observer
// whose samples keep finding nothing new backs off exponentially from its
// interval to idleCeiling. A detected change or a newly attached stream
// returns it to the base interval immediately.
type Hub struct {
	mu          sync.Mutex
	watches     map[string]*watch
	interval    time.Duration
	idleCeiling time.Duration
	sample      Sampler
	changed     func(string)
}

// A project with many repositories costs seconds of Git processes per sample.
// Resting sampleRest times as long as the sample took keeps an observer near a
// tenth of its cost whatever the project, up to maxSampleRest.
const (
	sampleRest    = 9
	maxSampleRest = 30 * time.Second
)

func rest(delay, sampled time.Duration) time.Duration {
	return max(delay, min(sampleRest*sampled, maxSampleRest))
}

// idleBackoffFactor bounds the idle cadence relative to the base interval.
const idleBackoffFactor = 4

type watch struct {
	sessions map[string]int
	pending  map[string]bool
	cancel   context.CancelFunc
	wake     chan struct{}
}

func NewHub(interval time.Duration, sample Sampler, changed func(string)) *Hub {
	return &Hub{watches: make(map[string]*watch), interval: interval, idleCeiling: idleBackoffFactor * interval, sample: sample, changed: changed}
}

// Acquire keeps the observer alive while a stream needs it. The returned
// release function is idempotent, so every disconnect path can call it.
func (h *Hub) Acquire(projectPath, sessionID string) func() {
	h.mu.Lock()
	current := h.watches[projectPath]
	running := current != nil
	if !running {
		ctx, cancel := context.WithCancel(context.Background())
		current = &watch{sessions: make(map[string]int), pending: make(map[string]bool), cancel: cancel, wake: make(chan struct{}, 1)}
		h.watches[projectPath] = current
		go h.run(ctx, projectPath, current)
	}
	current.sessions[sessionID]++
	current.pending[sessionID] = true
	if running {
		// An idle observer may be backed off; confirm the new stream promptly.
		select {
		case current.wake <- struct{}{}:
		default:
		}
	}
	h.mu.Unlock()
	var once sync.Once
	return func() {
		once.Do(func() {
			h.mu.Lock()
			defer h.mu.Unlock()
			if h.watches[projectPath] != current {
				return
			}
			current.sessions[sessionID]--
			if current.sessions[sessionID] == 0 {
				delete(current.sessions, sessionID)
				delete(current.pending, sessionID)
			}
			if len(current.sessions) == 0 {
				delete(h.watches, projectPath)
				current.cancel()
			}
		})
	}
}

func (h *Hub) run(ctx context.Context, projectPath string, current *watch) {
	read := func() (map[string][32]byte, error) {
		attempt, cancel := context.WithTimeout(ctx, 5*time.Second)
		defer cancel()
		return h.sample(attempt, projectPath)
	}
	var previous map[string][32]byte
	delay, sampled := h.interval, time.Duration(0)
	timer := time.NewTimer(delay)
	defer timer.Stop()
	wait := func() bool {
		timer.Reset(rest(delay, sampled))
		select {
		case <-ctx.Done():
			return false
		case <-current.wake:
			delay = h.interval
		case <-timer.C:
		}
		return true
	}
	for {
		started := time.Now()
		latest, err := read()
		sampled = time.Since(started)
		if err != nil {
			if !wait() {
				return
			}
			continue
		}
		changed := previous != nil && len(Changed(previous, latest)) != 0
		h.mu.Lock()
		if h.watches[projectPath] != current {
			h.mu.Unlock()
			return
		}
		ids := make([]string, 0, len(current.sessions))
		for id := range current.sessions {
			if changed || current.pending[id] {
				ids = append(ids, id)
				delete(current.pending, id)
			}
		}
		h.mu.Unlock()
		for _, id := range ids {
			if ctx.Err() != nil {
				return
			}
			h.changed(id)
		}
		previous = latest
		if changed || len(ids) != 0 {
			delay = h.interval
		} else if delay = 2 * delay; delay > h.idleCeiling {
			delay = h.idleCeiling
		}
		if !wait() {
			return
		}
	}
}
