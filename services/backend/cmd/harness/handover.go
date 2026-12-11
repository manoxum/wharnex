package main

import (
	"context"
	"log"
	"net"
	"sync"
	"time"

	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/session/residency"
	"kernl.local/harness/backend/internal/session/scanload"
	"kernl.local/harness/backend/internal/transport/leadership"
	"kernl.local/harness/backend/internal/transport/shutdown"
)

// runtimeHandover lets an activation start this backend beside the running
// one (scripts/stack/rolling.sh) so the interval without a backend lasts only
// as long as the takeover itself, not a whole startup:
//
//  1. standby: the previous backend still owns the runtime; this process only
//     reads, decoding every session's scan view (the slow part of a start);
//  2. handover: the previous backend starts draining; this process accepts
//     connections, which queue in the kernel instead of failing;
//  3. ownership: the previous backend has exited; this process refreshes only
//     the sessions written meanwhile and starts normally.
//
// A cold start owns the runtime at once and runs exactly as before.
type runtimeHandover struct {
	addr     string
	lease    *leadership.Lease
	preload  sync.WaitGroup
	early    net.Listener
	earlyErr error
}

func beginRuntime(databaseURL, addr string) *runtimeHandover {
	h := &runtimeHandover{addr: addr}
	lease, err := leadership.Acquire(context.Background(), databaseURL, leadership.Hooks{
		Standby: func() {
			log.Printf("runtime handover: standby; preloading sessions while the running backend serves")
			h.preload.Add(1)
			go h.preloadSessions(databaseURL)
		},
		Handover: func() {
			h.early, h.earlyErr = net.Listen("tcp", addr)
			log.Printf("runtime handover: previous backend draining; accepting connections (err=%v)", h.earlyErr)
		},
	})
	if err != nil {
		log.Fatalf("runtime leadership: %v", err)
	}
	h.lease = lease
	// The owner can leave between two polls, so the handover is not always
	// observed; accept connections now either way: they queue in the kernel
	// until the server is ready instead of being refused meanwhile.
	if h.early == nil {
		h.early, h.earlyErr = net.Listen("tcp", addr)
	}
	h.preload.Wait()
	return h
}

func (h *runtimeHandover) preloadSessions(databaseURL string) {
	defer h.preload.Done()
	began := time.Now()
	db, err := persistence.Open(databaseURL)
	if err != nil {
		log.Printf("runtime handover: preload skipped: %v", err)
		return
	}
	defer db.Close()
	db.SetMaxOpenConns(scanload.Partitions + 1)
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	snapshot, err := scanload.Take(ctx, db, residency.Projection, session.DecodeScanRow)
	if err != nil {
		// The store reads everything after the handover instead.
		log.Printf("runtime handover: preload skipped: %v", err)
		return
	}
	scanload.Stash(snapshot)
	log.Printf("runtime handover: preloaded %d sessions in %s", len(snapshot.Values), time.Since(began).Round(time.Millisecond))
}

// listener returns the connection queue opened when this process became the
// owner (or at handover), retrying the bind if that attempt failed.
func (h *runtimeHandover) listener() (net.Listener, error) {
	if h.early != nil {
		return h.early, nil
	}
	return net.Listen("tcp", h.addr)
}

// drain hands over to a standby replacement: it may start accepting
// connections, and live streams end so their clients reconnect to it.
func (h *runtimeHandover) drain() {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := h.lease.Drain(ctx); err != nil {
		log.Printf("runtime handover: drain announcement failed: %v", err)
	}
	shutdown.Begin()
}

// release gives the runtime to the replacement; it runs after every other
// shutdown step, so nothing of this process acts once the replacement starts.
func (h *runtimeHandover) release() { h.lease.Release() }
