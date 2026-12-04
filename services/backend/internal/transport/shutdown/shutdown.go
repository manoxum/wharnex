// Package shutdown is the process-wide signal that the HTTP server is handing
// over to its replacement.
//
// http.Server.Shutdown stops accepting connections and then waits for every
// active request to finish. Live streams (session events, terminal frames)
// never finish on their own, so without this signal a replaced backend kept
// its old connections open until the shutdown deadline, and clients only
// reconnected to the new backend after that. Streams select on Draining and
// end at once; ordinary requests still complete normally.
package shutdown

import "sync"

var (
	once     sync.Once
	draining = make(chan struct{})
)

// Begin marks the process as draining. It is idempotent.
func Begin() { once.Do(func() { close(draining) }) }

// Draining is closed once Begin has been called.
func Draining() <-chan struct{} { return draining }

// Either returns a channel closed when done closes or the process starts
// draining. The helper goroutine ends with whichever happens first, so a
// stream that ends normally does not leave it behind.
func Either(done <-chan struct{}) <-chan struct{} {
	merged := make(chan struct{})
	go func() {
		defer close(merged)
		select {
		case <-done:
		case <-draining:
		}
	}()
	return merged
}
