package runtime

import (
	"database/sql"
	"encoding/json"
	"kernl.local/harness/backend/internal/app/database/contracts"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/persistence/schema"
	"path/filepath"
	"testing"
)

func TestRuntimeSQLiteHandleRetainsCatalogAndReadOnlySQLWithoutExposingItsPath(t *testing.T) {
	address := persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite"))
	internal, err := persistence.OpenReady(t.Context(), address)
	if err != nil {
		t.Fatal(err)
	}
	defer internal.Close()
	if err = schema.Initialize(t.Context(), internal); err != nil {
		t.Fatal(err)
	}
	connection, err := ParseInternal(address)
	if err != nil {
		t.Fatal(err)
	}
	encoded, _ := json.Marshal(connection)
	var public contracts.Connection
	if err = json.Unmarshal([]byte(`{"LocalSQLiteURL":"sqlite:/outside","localSQLiteURL":"sqlite:/outside"}`), &public); err != nil {
		t.Fatal(err)
	}
	if public.LocalSQLiteURL != "" || string(encoded) == address {
		t.Fatal("local path crossed the public request boundary")
	}
	catalog, err := InspectSQLite(t.Context(), address)
	if err != nil || len(catalog.Tables) < 15 {
		t.Fatalf("catalog: %#v %v", catalog, err)
	}
	db, err := OpenSQLite(address)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	tx, err := db.BeginTx(t.Context(), &sql.TxOptions{ReadOnly: true})
	if err != nil {
		t.Fatal(err)
	}
	if err = ConfigureTransaction(t.Context(), db, tx, true, 1e9); err != nil {
		t.Fatal(err)
	}
	var count int
	if err = tx.QueryRow(`SELECT count(*) FROM harness_tasks`).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec(`DELETE FROM harness_tasks`); err == nil {
		t.Fatal("read-only grant allowed a mutation")
	}
	tx.Rollback()
	for _, query := range []string{`ATTACH DATABASE '/outside' AS other`, `VACUUM INTO '/outside'`, `SELECT load_extension('/outside')`} {
		if _, err = db.Exec(query); err == nil {
			t.Fatalf("runtime handle escaped its database: %s", query)
		}
	}
}
