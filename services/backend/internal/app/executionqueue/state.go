package executionqueue

import (
	"os"
	"path/filepath"
	"strconv"
	"sync"
)

// Queue is the single scheduling seam for every Agent plan
// execution. It preserves FIFO ordering within one project while allowing
// unrelated projects to execute independently.
//
// Capacity is five by default for parallel Protected work. Protected
// verification itself does not need exclusivity — it runs in an isolated
// temporary clone, and the only host-facing write (pushing the verified
// integration branch into the host .git) is serialized separately under the
// project apply lock. Capacity therefore exists as an operator knob for
// machines with the disk and RAM headroom to verify two chats at once: each
// concurrent runner claims a full container memory allowance plus a complete
// project clone, so raising it on a small machine trades queueing delay for
// the far worse out-of-disk/out-of-memory failures this codebase already
// classifies as unrepairable.
type Queue struct {
	capacity int
	mu       sync.Mutex
	projects map[string]*projectState
}

type projectState struct {
	active  int
	waiters []*waiter
}

// WHARNESS_PROJECT_EXECUTION_CONCURRENCY may tune this for the host.
const DefaultCapacity = 5

func projectExecutionConcurrency() int {
	raw := os.Getenv("WHARNESS_PROJECT_EXECUTION_CONCURRENCY")
	parsed, err := strconv.Atoi(raw)
	if err != nil || parsed < 1 {
		return DefaultCapacity
	}
	if parsed > 8 {
		return 8
	}
	return parsed
}

type waiter struct {
	sessionID string
	ready     chan struct{}
}

type Ticket struct {
	queue    *Queue
	project  string
	position int
	queued   bool
	once     *sync.Once
}

// MaxCapacity caps the operator knob. Each concurrent
// runner claims a full container memory allowance plus a complete project
// clone, so an unbounded value trades queueing delay — which is recoverable —
// for out-of-disk and out-of-memory failures, which this codebase already
// classifies as unrepairable by any source patch.
const MaxCapacity = 8

func New() *Queue {
	return &Queue{capacity: projectExecutionConcurrency(), projects: make(map[string]*projectState)}
}

func (ticket Ticket) Position() int { return ticket.position }
func (ticket Ticket) Queued() bool  { return ticket.queued }

// Waiting observes one project's FIFO without exposing its lock or mutable state.
func (q *Queue) Waiting(projectPath string) int {
	q.mu.Lock()
	defer q.mu.Unlock()
	if state := q.projects[filepath.Clean(projectPath)]; state != nil {
		return len(state.waiters)
	}
	return 0
}
