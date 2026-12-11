package streams

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

func writeSSE(w io.Writer, value any) {
	data, _ := json.Marshal(value)
	fmt.Fprintf(w, "data: %s\n\n", data)
}

type sseStream struct {
	w       http.ResponseWriter
	flusher http.Flusher
	request *http.Request
}

func (s *sseStream) send(value any) error {
	writeSSE(s.w, value)
	s.flusher.Flush()
	return nil
}

func (s *sseStream) heartbeat() error {
	fmt.Fprint(s.w, ": heartbeat\n\n")
	s.flusher.Flush()
	return nil
}

func (s *sseStream) done() <-chan struct{} { return s.request.Context().Done() }
