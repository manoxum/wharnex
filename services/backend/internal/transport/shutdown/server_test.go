package shutdown_test

import (
	"bufio"
	"context"
	"fmt"
	"net"
	"net/http"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/transport/shutdown"
)

// An open stream must not hold http.Server.Shutdown until its deadline: the
// replaced backend has to let go of its clients as soon as it is told to stop.
func TestShutdownReturnsPromptlyWithAnOpenStream(t *testing.T) {
	shutdown.ResetForTest()
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	ready := make(chan struct{})
	server := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, ": open\n\n")
		w.(http.Flusher).Flush()
		close(ready)
		<-shutdown.Either(r.Context().Done())
	})}
	go server.Serve(listener)

	response, err := http.Get("http://" + listener.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	<-ready

	began := time.Now()
	shutdown.Begin()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := server.Shutdown(ctx); err != nil {
		t.Fatalf("shutdown: %v", err)
	}
	if elapsed := time.Since(began); elapsed > time.Second {
		t.Fatalf("shutdown waited %s for an open stream", elapsed)
	}
	reader := bufio.NewReader(response.Body)
	for {
		if _, err := reader.ReadString('\n'); err != nil {
			break // the client sees the stream end and can reconnect
		}
	}
}
