package sqlitecontracts_test

import (
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/session"
	"path/filepath"
	"testing"
	"time"
)

func open(t *testing.T, address string) *session.Store {
	t.Helper()
	store, err := session.NewSQLStore(t.Context(), address, "")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { store.Close() })
	return store
}
func TestSQLiteRestartPreservesCompleteSessionAndEventLedger(t *testing.T) {
	address := persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite"))
	store := open(t, address)
	item := domain.Session{ID: "ses_one", ProjectPath: "/project", State: "ready", CreatedAt: time.Now().UTC()}
	if err := store.Put(item); err != nil {
		t.Fatal(err)
	}
	event := domain.Event{ID: "evt_one", SessionID: item.ID, Type: "plan_received", Timestamp: time.Now().UTC(), Data: map[string]any{"body": "full original plan"}}
	if err := store.AppendEvent(event); err != nil {
		t.Fatal(err)
	}
	if err := store.Close(); err != nil {
		t.Fatal(err)
	}
	reopened := open(t, address)
	got, err := reopened.Get(item.ID)
	if err != nil || got.ProjectPath != item.ProjectPath {
		t.Fatalf("session: %#v %v", got, err)
	}
	events, err := reopened.EventHistory(item.ID)
	if err != nil || len(events) != 1 || events[0].Data["body"] != "full original plan" {
		t.Fatalf("event ledger: %#v %v", events, err)
	}
}
func TestSQLiteTranscriptMergePreservesBackendRows(t *testing.T) {
	store := open(t, persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite")))
	at := time.Now().UTC()
	if err := store.SaveWorkspaceChat(domain.WorkspaceChat{ID: "chat", ProjectPath: "/project", Title: "title", CreatedAt: at, UpdatedAt: at}); err != nil {
		t.Fatal(err)
	}
	payload := map[string]any{"role": "assistant", "text": "complete", "_wharnex_transcript_owned": true}
	if err := store.AppendWorkspaceChatItems("chat", []domain.WorkspaceChatItem{{ID: "item", ChatID: "chat", CreatedAt: at, Payload: payload}}); err != nil {
		t.Fatal(err)
	}
	if err := store.ReplaceWorkspaceChatItems("chat", nil); err != nil {
		t.Fatal(err)
	}
	rows, err := store.ListWorkspaceChatItems("chat")
	if err != nil || len(rows) != 1 {
		t.Fatalf("backend transcript: %#v %v", rows, err)
	}
}
