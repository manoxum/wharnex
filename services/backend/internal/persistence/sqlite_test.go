package persistence_test

import (
	"context"
	"database/sql"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/persistence/schema"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestSQLiteApplicationSchemaAndPreparedValues(t *testing.T) {
	db, err := persistence.OpenReady(t.Context(), persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite")))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err = schema.Initialize(t.Context(), db); err != nil {
		t.Fatal(err)
	}
	at := time.Now().UTC().Truncate(time.Microsecond)
	if _, err = db.Exec(`INSERT INTO harness_sessions(id,project_path,state,created_at,payload) VALUES($1,$2,$3,$4,$5)`, "sid", "/project", "IDLE", at, []byte(`{"secret":"literal ::jsonb FOR UPDATE"}`)); err != nil {
		t.Fatal(err)
	}
	var loaded time.Time
	var payload []byte
	if err = db.QueryRow(`SELECT created_at,payload FROM harness_sessions WHERE id=ANY($1::text[])`, []string{"sid"}).Scan(&loaded, &payload); err != nil {
		t.Fatal(err)
	}
	if !loaded.Equal(at) {
		t.Fatalf("timestamp changed: %s vs %s", loaded, at)
	}
	tx, err := db.BeginTx(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback()
	if _, err = tx.Exec(`SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, "identity"); err != nil {
		t.Fatal(err)
	}
}

func TestSQLiteReadOnlyTransactionsCannotDisableTheirOwnBoundary(t *testing.T) {
	db, err := persistence.OpenReady(t.Context(), persistence.SQLiteURL(filepath.Join(t.TempDir(), "read-only.sqlite")))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err = db.Exec(`CREATE TABLE records (value text)`); err != nil {
		t.Fatal(err)
	}
	tx, err := db.BeginTx(t.Context(), &sql.TxOptions{ReadOnly: true})
	if err != nil {
		t.Fatal(err)
	}
	for _, query := range []string{`DELETE FROM records`, `PRAGMA query_only=OFF`, `SELECT 1; COMMIT; DELETE FROM records`, `WITH changed AS (DELETE FROM records RETURNING *) SELECT * FROM changed`} {
		if _, err = tx.Exec(query); err == nil {
			t.Fatalf("read-only escape accepted: %s", query)
		}
	}
	var value string
	if err = tx.QueryRow(`SELECT 'DELETE is data'`).Scan(&value); err != nil {
		t.Fatal(err)
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`INSERT INTO records VALUES ('normal write')`); err != nil {
		t.Fatal(err)
	}
}

func TestMissingEstablishedDatabaseNeverBecomesAnEmptyReplacement(t *testing.T) {
	file := filepath.Join(t.TempDir(), "missing.sqlite")
	if err := os.WriteFile(file+".initialized", []byte("sqlite-schema-v1"), 0600); err != nil {
		t.Fatal(err)
	}
	if db, err := persistence.Open(persistence.SQLiteURL(file)); err == nil {
		db.Close()
		t.Fatal("missing established database was recreated")
	}
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Fatal("failed startup wrote a replacement database")
	}
}

func TestForeignSQLiteFileIsRefusedWithoutChangingItsJournalOrRecords(t *testing.T) {
	file := filepath.Join(t.TempDir(), "other.sqlite")
	other, err := sql.Open("sqlite", file)
	if err != nil {
		t.Fatal(err)
	}
	defer other.Close()
	if _, err = other.Exec(`CREATE TABLE important (content text); INSERT INTO important VALUES ('preserve')`); err != nil {
		t.Fatal(err)
	}
	if db, err := persistence.Open(persistence.SQLiteURL(file)); err == nil {
		db.Close()
		t.Fatal("foreign database accepted")
	}
	var journal, value string
	if err = other.QueryRow(`PRAGMA journal_mode`).Scan(&journal); err != nil || journal != "delete" {
		t.Fatalf("foreign journal changed: %s %v", journal, err)
	}
	if err = other.QueryRow(`SELECT content FROM important`).Scan(&value); err != nil || value != "preserve" {
		t.Fatal("foreign records changed")
	}
}

func TestSQLiteRejectsInvalidJSONAndBooleanRecordsLikeTheExistingStore(t *testing.T) {
	db, err := persistence.OpenReady(t.Context(), persistence.SQLiteURL(filepath.Join(t.TempDir(), "types.sqlite")))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err = schema.Initialize(t.Context(), db); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`INSERT INTO harness_events(id,session_id,type,occurred_at,data)VALUES('bad','session','test',now(),'not json')`); err == nil {
		t.Fatal("invalid JSON persisted")
	}
	if _, err = db.Exec(`UPDATE harness_chat_agent_provider_state SET paused=2`); err == nil {
		t.Fatal("invalid boolean persisted")
	}
}
