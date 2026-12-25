// Package projectcatalog keeps every open window on the same project list.
package projectcatalog

import (
	"log"
	"slices"
	"sync"
	"time"

	"kernl.local/harness/backend/internal/domain"
)

type Lister func() ([]domain.KnownProjectRef, error)

// Hub publishes the project list when a project enters or leaves it. One
// observer serves every subscriber and runs only while there is one. Changes
// made through the API arrive at once through Notify; the interval catches
// what happens outside it, such as a folder deleted in a terminal.
type Hub struct {
	mu          sync.Mutex
	interval    time.Duration
	list        Lister
	subscribers map[chan []domain.KnownProjectRef]struct{}
	latest      []domain.KnownProjectRef
	known       bool
	wake        chan struct{}
	stop        chan struct{}
}

func NewHub(interval time.Duration, list Lister) *Hub {
	return &Hub{interval: interval, list: list, subscribers: make(map[chan []domain.KnownProjectRef]struct{}), wake: make(chan struct{}, 1)}
}

// Subscribe delivers the current list and then each new one. A slow reader
// skips intermediate lists but always receives the newest.
func (h *Hub) Subscribe() (<-chan []domain.KnownProjectRef, func()) {
	h.mu.Lock()
	defer h.mu.Unlock()
	updates := make(chan []domain.KnownProjectRef, 1)
	h.subscribers[updates] = struct{}{}
	if h.stop == nil {
		h.stop, h.known = make(chan struct{}), false
		go h.run(h.stop)
	} else if h.known {
		updates <- h.latest
	}
	var once sync.Once
	return updates, func() {
		once.Do(func() {
			h.mu.Lock()
			defer h.mu.Unlock()
			delete(h.subscribers, updates)
			close(updates)
			if len(h.subscribers) == 0 {
				close(h.stop)
				h.stop = nil
			}
		})
	}
}

// Notify makes the observer read the list now. It never blocks, and a nil Hub
// ignores it.
func (h *Hub) Notify() {
	if h == nil {
		return
	}
	select {
	case h.wake <- struct{}{}:
	default:
	}
}

func (h *Hub) run(stop chan struct{}) {
	ticker := time.NewTicker(h.interval)
	defer ticker.Stop()
	failing := false
	for {
		projects, err := h.list()
		if err != nil && !failing {
			log.Printf("project-catalog: list projects: %v", err)
		}
		failing = err != nil
		if err == nil {
			h.publish(stop, projects)
		}
		select {
		case <-stop:
			return
		case <-h.wake:
		case <-ticker.C:
		}
	}
}

func (h *Hub) publish(stop chan struct{}, projects []domain.KnownProjectRef) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.stop != stop || h.known && slices.Equal(h.latest, projects) {
		return
	}
	h.latest, h.known = projects, true
	for updates := range h.subscribers {
		select {
		case <-updates:
		default:
		}
		updates <- projects
	}
}
