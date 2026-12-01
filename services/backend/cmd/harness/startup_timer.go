package main

import (
	"log"
	"time"
)

// startupTimer logs how long each start-up phase took, so a slow start shows where it went instead of one long silence
// before "listening". Phases are sequential: each reports the time since the previous one.
type startupTimer struct{ began, last time.Time }

func newStartupTimer() *startupTimer {
	now := time.Now()
	return &startupTimer{began: now, last: now}
}

func (t *startupTimer) phase(name string) {
	now := time.Now()
	log.Printf("startup: %s took %s", name, now.Sub(t.last).Round(time.Millisecond))
	t.last = now
}

func (t *startupTimer) done() {
	log.Printf("startup: ready to serve after %s", time.Since(t.began).Round(time.Millisecond))
}
