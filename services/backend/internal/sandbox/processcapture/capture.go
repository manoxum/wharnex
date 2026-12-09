package processcapture

import (
	"strings"
	"sync"

	"kernl.local/harness/backend/internal/sandbox/contracts"
)

type Capture struct {
	mu       sync.Mutex
	stream   string
	buffer   strings.Builder
	callback contracts.StreamCallback
}

func New(stream string, callback contracts.StreamCallback) *Capture {
	return &Capture{stream: stream, callback: callback}
}

func (w *Capture) Write(p []byte) (int, error) {
	w.mu.Lock()
	_, _ = w.buffer.Write(p)
	callback := w.callback
	stream := w.stream
	text := string(append([]byte(nil), p...))
	w.mu.Unlock()
	if callback != nil && text != "" {
		callback(stream, text)
	}
	return len(p), nil
}

func (w *Capture) String() string {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.buffer.String()
}
