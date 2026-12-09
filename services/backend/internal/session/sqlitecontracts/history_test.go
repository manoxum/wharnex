package sqlitecontracts_test

import (
	"encoding/json"
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/oplog"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/session"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestSQLiteLegacyJSONMigrationIsIdempotent(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "sessions.json")
	address := persistence.SQLiteURL(filepath.Join(dir, "app.sqlite"))
	raw, _ := json.Marshal(map[string]any{"version": 1, "sessions": []domain.Session{{ID: "legacy", ProjectPath: "/project", State: "ready", CreatedAt: time.Now().UTC()}}})
	if err := os.WriteFile(file, raw, 0600); err != nil {
		t.Fatal(err)
	}
	first, err := session.NewSQLStore(t.Context(), address, file)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = first.Update("legacy", func(item *domain.Session) error { item.State = "applied"; return nil }); err != nil {
		t.Fatal(err)
	}
	first.Close()
	second, err := session.NewSQLStore(t.Context(), address, file)
	if err != nil {
		t.Fatal(err)
	}
	defer second.Close()
	item, err := second.Get("legacy")
	if err != nil || item.State != "applied" {
		t.Fatalf("legacy migration overwrote newer state: %#v %v", item, err)
	}
}
func TestSQLiteHistorySearchAndInertOrchestratorRows(t *testing.T) {
	address := persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite"))
	store := open(t, address)
	at := time.Now().UTC()
	if err := store.AppendOperationalLog(t.Context(), []oplog.Record{{ID: "log", OccurredAt: at, Source: "backend", Component: "runtime", Level: "info", Message: "Proteção disponível", Data: map[string]any{"nested": []any{"intact"}}}}); err != nil {
		t.Fatal(err)
	}
	rows, err := store.QueryOperationalLog(t.Context(), oplog.Filter{Search: "PROTEÇÃO"})
	if err != nil || len(rows) != 1 {
		t.Fatalf("Unicode search: %#v %v", rows, err)
	}
	task, err := store.EnqueueChatAgentTask(session.ChatAgentTask{Type: "BOT_WRITE", ChatID: "historical", Payload: json.RawMessage(`{}`)})
	if err != nil {
		t.Fatal(err)
	}
	db, err := persistence.OpenReady(t.Context(), address)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err = db.Exec(`UPDATE harness_tasks SET source='orchestrator',status='LEASED',lease_expires_at=$1 WHERE task_id=$2`, at.Add(-time.Hour), task.TaskID); err != nil {
		t.Fatal(err)
	}
	claimed, err := store.ClaimChatAgentTask("worker", time.Minute)
	if err != nil || claimed != nil {
		t.Fatalf("retired task claimed: %#v %v", claimed, err)
	}
	var status string
	if err = db.QueryRow(`SELECT status FROM harness_tasks WHERE task_id=$1`, task.TaskID).Scan(&status); err != nil || status != "LEASED" {
		t.Fatalf("inert historical row mutated: %s %v", status, err)
	}
}
