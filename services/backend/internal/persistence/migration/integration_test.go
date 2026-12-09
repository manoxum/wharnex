package migration_test

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"kernl.local/harness/backend/internal/automationhold"
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/persistence/migration"
	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/uitesting/sessionvault"
	"net/url"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func postgres(t *testing.T) (string, *sql.DB, *session.Store) {
	t.Helper()
	address := os.Getenv("WHARNEX_MIGRATION_TEST_POSTGRES")
	if address == "" {
		t.Skip("WHARNEX_MIGRATION_TEST_POSTGRES not configured")
	}
	admin, err := persistence.OpenReady(t.Context(), address)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { admin.Close() })
	name := fmt.Sprintf("sqlite_contract_%d", time.Now().UnixNano())
	if _, err = admin.Exec(`CREATE SCHEMA ` + name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { admin.Exec(`DROP SCHEMA ` + name + ` CASCADE`) })
	parsed, err := url.Parse(address)
	if err != nil {
		t.Fatal(err)
	}
	query := parsed.Query()
	query.Set("search_path", name)
	parsed.RawQuery = query.Encode()
	address = parsed.String()
	store, err := session.NewSQLStore(t.Context(), address, "")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { store.Close() })
	holds, err := automationhold.OpenPostgres(t.Context(), address, automationhold.Catalog{})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { holds.Close() })
	vault, err := sessionvault.OpenPostgres(t.Context(), address)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { vault.Close() })
	db, err := persistence.OpenReady(t.Context(), address)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	return address, db, store
}
func TestPostgresSQLitePostgresRoundTripPreservesEveryRecord(t *testing.T) {
	address, source, store := postgres(t)
	at := time.Now().UTC().Truncate(time.Microsecond)
	if err := store.Put(domain.Session{ID: "ses_roundtrip", ProjectPath: "/workspace/á", State: "ready", CreatedAt: at, RequestContextArchives: map[string]string{"request": "private-object-key"}}); err != nil {
		t.Fatal(err)
	}
	if err := store.AppendEvent(domain.Event{ID: "event", SessionID: "ses_roundtrip", Type: "plan_received", Timestamp: at, Data: map[string]any{"body": "entire evidence"}}); err != nil {
		t.Fatal(err)
	}
	if _, err := store.EnqueueChatAgentTask(session.ChatAgentTask{Type: "BOT_WRITE", ChatID: "chat", Payload: json.RawMessage(`{"large":9007199254740993,"null":null}`)}); err != nil {
		t.Fatal(err)
	}
	if _, err := source.Exec(`INSERT INTO wharnex_automation_holds(sid,active,held_until) VALUES('test',true,$1)`, at); err != nil {
		t.Fatal(err)
	}

	// Simulate the older installation's ALTER-added column order and inert tables.
	if _, err := source.Exec(`DROP VIEW harness_chat_agent_tasks; ALTER TABLE harness_tasks RENAME COLUMN source TO temporary_source; ALTER TABLE harness_tasks ADD COLUMN source text NOT NULL DEFAULT 'chat'; ALTER TABLE harness_tasks DROP COLUMN temporary_source CASCADE`); err != nil {
		t.Fatal(err)
	}
	if _, err := source.Exec(`CREATE TABLE harness_orchestrator_plans (id text PRIMARY KEY,project_path text NOT NULL,status text NOT NULL,created_at timestamptz NOT NULL,updated_at timestamptz NOT NULL,payload jsonb NOT NULL); INSERT INTO harness_orchestrator_plans VALUES('historical','/workspace','ARCHIVED',now(),now(),'{"old":"preserved"}')`); err != nil {
		t.Fatal(err)
	}
	if _, err := source.Exec(`CREATE TABLE harness_task_dependencies(task_id text NOT NULL,depends_on_task_id text NOT NULL,PRIMARY KEY(task_id,depends_on_task_id)); INSERT INTO harness_task_dependencies VALUES('historical-a','historical-b'); CREATE TABLE harness_task_runs(id text PRIMARY KEY,task_id text NOT NULL,project_path text NOT NULL,attempt integer NOT NULL,status text NOT NULL,started_at timestamptz NOT NULL,completed_at timestamptz,payload jsonb NOT NULL); INSERT INTO harness_task_runs VALUES('historical-run','historical-a','/project',2,'ARCHIVED',now(),NULL,'{"complete":true}')`); err != nil {
		t.Fatal(err)
	}
	if _, err := source.Exec(`INSERT INTO wharnex_ui_test_sessions(sid,project_path,environment_id,test_id,origin,sealed_state,captured_at,expires_at) VALUES('sealed-fixture','/project','local','test','http://localhost','opaque-ciphertext',now(),now()+interval '1 hour')`); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(t.TempDir(), "application.sqlite")
	report, err := migration.ToSQLite(t.Context(), address, file)
	if err != nil {
		t.Fatal(err)
	}
	if len(report.Tables) < 15 {
		t.Fatalf("incomplete inventory: %#v", report)
	}
	native, err := session.NewSQLStore(t.Context(), persistence.SQLiteURL(file), "")
	if err != nil {
		t.Fatal(err)
	}
	item, err := native.Get("ses_roundtrip")
	if err != nil || item.RequestContextArchives["request"] != "private-object-key" {
		t.Fatalf("server-only session state: %#v %v", item, err)
	}
	native.Close()
	_, target, _ := postgres(t)
	if _, err = target.Exec(`CREATE TABLE harness_orchestrator_plans (id text PRIMARY KEY,project_path text NOT NULL,status text NOT NULL,created_at timestamptz NOT NULL,updated_at timestamptz NOT NULL,payload jsonb NOT NULL)`); err != nil {
		t.Fatal(err)
	}
	if _, err = target.Exec(`CREATE TABLE harness_task_dependencies(task_id text NOT NULL,depends_on_task_id text NOT NULL,PRIMARY KEY(task_id,depends_on_task_id)); CREATE TABLE harness_task_runs(id text PRIMARY KEY,task_id text NOT NULL,project_path text NOT NULL,attempt integer NOT NULL,status text NOT NULL,started_at timestamptz NOT NULL,completed_at timestamptz,payload jsonb NOT NULL)`); err != nil {
		t.Fatal(err)
	}
	reverse, err := migration.FromSQLite(t.Context(), file, target, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(reverse.Tables) != len(report.Tables) {
		t.Fatal("reverse migration lost tables")
	}
	for i, table := range report.Tables {
		if table != reverse.Tables[i] {
			t.Fatalf("round trip differs for %s: %#v vs %#v", table.Table, table, reverse.Tables[i])
		}
	}
	// Re-publication never overwrites a destination or modifies the PostgreSQL source.
	if _, err = migration.ToSQLite(t.Context(), address, file); err == nil {
		t.Fatal("existing destination overwritten")
	}
	var count int
	if err = source.QueryRow(`SELECT count(*) FROM harness_sessions`).Scan(&count); err != nil || count != 1 {
		t.Fatalf("source changed: %d %v", count, err)
	}
}
func TestMigrationRefusesLiveBackendAndUnknownSchema(t *testing.T) {
	address, db, _ := postgres(t)
	conn, err := db.Conn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	if _, err = conn.ExecContext(t.Context(), `SELECT pg_advisory_lock($1)`, int64(0x57484e5801)); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(t.TempDir(), "blocked.sqlite")
	if _, err = migration.ToSQLite(t.Context(), address, file); err == nil {
		t.Fatal("live backend was bypassed")
	}
	if _, err = os.Stat(file); !os.IsNotExist(err) {
		t.Fatal("failed migration published a database")
	}
	conn.ExecContext(t.Context(), `SELECT pg_advisory_unlock($1)`, int64(0x57484e5801))
	if _, err = db.Exec(`CREATE TABLE harness_future_data (id text, payload text)`); err != nil {
		t.Fatal(err)
	}
	if _, err = migration.ToSQLite(t.Context(), address, file); err == nil {
		t.Fatal("unknown source records discarded")
	}
	if _, err = os.Stat(file); !os.IsNotExist(err) {
		t.Fatal("unsupported schema published a database")
	}
}
