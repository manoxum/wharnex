package executionqueue

// Capacity reports the configured number of plans one project may
// verify at a time.
func (q *Queue) Capacity() int {
	q.mu.Lock()
	defer q.mu.Unlock()
	return q.capacity
}

// SetCapacity adjusts how many plans one project may verify concurrently.
//
// Lowering it never interrupts work already running: an over-capacity project
// simply admits nobody new until it drains back under the new limit, because
// admission compares against the live capacity. Raising it releases exactly
// the number of waiters the new headroom allows, in FIFO order, so a queue
// that is already waiting benefits immediately instead of only affecting
// plans submitted afterwards.
func (q *Queue) SetCapacity(capacity int) int {
	if capacity < 1 {
		capacity = 1
	}
	if capacity > MaxCapacity {
		capacity = MaxCapacity
	}
	q.mu.Lock()
	defer q.mu.Unlock()
	q.capacity = capacity
	for _, state := range q.projects {
		q.admitWaiters(state)
	}
	return q.capacity
}

// admitWaiters releases as many queued plans as the current capacity allows,
// in FIFO order. Callers hold q.mu.
//
// Draining against the live capacity — rather than handing a freed slot
// straight to the next waiter — is what makes the capacity knob safe to lower
// while work is in flight: an over-capacity project admits nobody until it has
// drained back under the new limit, and a raised capacity immediately benefits
// plans that are already waiting instead of only later submissions.
func (q *Queue) admitWaiters(state *projectState) {
	for state.active < q.capacity && len(state.waiters) > 0 {
		next := state.waiters[0]
		state.waiters = state.waiters[1:]
		state.active++
		close(next.ready)
	}
}
