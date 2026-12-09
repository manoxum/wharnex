package executionqueue

import (
	"context"

	"path/filepath"

	"sync"
)

func (q *Queue) Acquire(ctx context.Context, projectPath, sessionID string, onQueued ...func(int)) (Ticket, error) {
	project := filepath.Clean(projectPath)
	q.mu.Lock()
	state := q.projects[project]
	if state == nil {
		state = &projectState{}
		q.projects[project] = state
	}
	if state.active < q.capacity {
		state.active++
		q.mu.Unlock()
		return Ticket{queue: q, project: project, once: &sync.Once{}}, nil
	}
	waiter := &waiter{sessionID: sessionID, ready: make(chan struct{})}
	state.waiters = append(state.waiters, waiter)
	position := len(state.waiters)
	q.mu.Unlock()
	if len(onQueued) > 0 && onQueued[0] != nil {
		onQueued[0](position)
	}

	select {
	case <-waiter.ready:
		return Ticket{queue: q, project: project, position: position, queued: true, once: &sync.Once{}}, nil
	case <-ctx.Done():
		q.mu.Lock()
		removed := false
		for index, candidate := range state.waiters {
			if candidate == waiter {
				state.waiters = append(state.waiters[:index], state.waiters[index+1:]...)
				removed = true
				break
			}
		}
		q.mu.Unlock()
		if !removed {
			<-waiter.ready
			q.release(project)
		}
		return Ticket{}, ctx.Err()
	}
}

func (ticket *Ticket) Release() {
	if ticket == nil || ticket.queue == nil || ticket.once == nil {
		return
	}
	ticket.once.Do(func() { ticket.queue.release(ticket.project) })
}

func (q *Queue) release(project string) {
	q.mu.Lock()
	defer q.mu.Unlock()
	state := q.projects[project]
	if state == nil {
		return
	}
	state.active--
	q.admitWaiters(state)
	if state.active <= 0 && len(state.waiters) == 0 {
		delete(q.projects, project)
	}
}
