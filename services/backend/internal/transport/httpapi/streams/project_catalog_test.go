package streams

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"golang.org/x/net/websocket"

	"kernl.local/harness/backend/internal/config"
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/projectcatalog"
)

func TestProjectCatalogReachesEveryWindow(t *testing.T) {
	var removed atomic.Bool
	hub := projectcatalog.NewHub(time.Hour, func() ([]domain.KnownProjectRef, error) {
		if removed.Load() {
			return []domain.KnownProjectRef{}, nil
		}
		return []domain.KnownProjectRef{{ProjectPath: "/work/a"}}, nil
	})
	api := &routes{catalog: hub, cfg: config.Config{FrontendOrigin: "http://127.0.0.1:6969"}}
	server := httptest.NewServer(http.HandlerFunc(api.projectCatalogEvents))
	t.Cleanup(server.Close)
	read := func(conn *websocket.Conn) projectCatalogEvent {
		t.Helper()
		_ = conn.SetReadDeadline(time.Now().Add(5 * time.Second))
		var event projectCatalogEvent
		if err := websocket.JSON.Receive(conn, &event); err != nil {
			t.Fatal(err)
		}
		return event
	}
	var windows []*websocket.Conn
	for range 2 {
		conn, err := websocket.Dial("ws"+strings.TrimPrefix(server.URL, "http"), "", "http://127.0.0.1:6969")
		if err != nil {
			t.Fatal(err)
		}
		defer conn.Close()
		if first := read(conn); first.Type != "projects.snapshot" || len(first.Projects) != 1 {
			t.Fatalf("first = %#v", first)
		}
		windows = append(windows, conn)
	}
	removed.Store(true)
	hub.Notify()
	for _, conn := range windows {
		if next := read(conn); next.Projects == nil || len(next.Projects) != 0 {
			t.Fatalf("next = %#v", next)
		}
	}
}
