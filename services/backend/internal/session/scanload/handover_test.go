package scanload_test

import (
	"context"
	"database/sql"
	"fmt"
	"net/url"
	"os"
	"sort"
	"testing"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/session/residency"
	"kernl.local/harness/backend/internal/session/scanload"
)

func isolatedDatabase(t *testing.T) string {
	t.Helper()
	databaseURL := os.Getenv("WHARNESS_TEST_DATABASE_URL") // Existing test compatibility boundary.
	if databaseURL == "" {
		t.Skip("WHARNESS_TEST_DATABASE_URL is not configured")
	}
	admin, err := sql.Open("pgx", databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	schema := fmt.Sprintf("scanload_test_%d", time.Now().UnixNano())
	t.Cleanup(func() { admin.Exec(`DROP SCHEMA ` + schema + ` CASCADE`); admin.Close() })
	if _, err := admin.Exec(`CREATE SCHEMA ` + schema); err != nil {
		t.Fatal(err)
	}
	connection, _ := url.Parse(databaseURL)
	query := connection.Query()
	query.Set("search_path", schema)
	connection.RawQuery = query.Encode()
	return connection.String()
}

func states(store *session.Store) map[string]string {
	out := map[string]string{}
	for _, item := range store.List() {
		out[item.ID] = item.State
	}
	return out
}

// A replacement backend reads the scan view while the old one still writes;
// after the handover it must see exactly what the old one left, reading only
// what changed.
func TestHandoverSnapshotAdoptsEveryWriteMadeAfterIt(t *testing.T) {
	databaseURL := isolatedDatabase(t)
	ctx := context.Background()
	old, err := session.NewPostgresStore(ctx, databaseURL, "")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { old.Close() })
	created := time.Now().UTC()
	for index, id := range []string{"ses_kept", "ses_updated", "ses_deleted"} {
		if err := old.Put(domain.Session{ID: id, ProjectPath: "/p", State: "ready", CreatedAt: created.Add(time.Duration(index) * time.Second)}); err != nil {
			t.Fatal(err)
		}
	}
	db, err := sql.Open("pgx", databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	snapshot, err := scanload.Take(ctx, db, residency.Projection, session.DecodeScanRow)
	if err != nil {
		t.Fatal(err)
	}

	// The old backend keeps serving after the snapshot.
	if _, err := old.Update("ses_updated", func(item *domain.Session) error { item.State = "applied"; return nil }); err != nil {
		t.Fatal(err)
	}
	if err := old.Delete("ses_deleted"); err != nil {
		t.Fatal(err)
	}
	if err := old.Put(domain.Session{ID: "ses_new", ProjectPath: "/p", State: "ready", CreatedAt: created.Add(time.Hour)}); err != nil {
		t.Fatal(err)
	}
	// A writer whose transaction began long before the snapshot commits after it.
	late := domain.Session{ID: "ses_late", ProjectPath: "/p", State: "late", CreatedAt: created}
	if err := old.Put(late); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(`UPDATE harness_sessions SET updated_at = $2 WHERE id = $1`, late.ID, snapshot.At.Add(-10*time.Minute)); err != nil {
		t.Fatal(err)
	}

	scanload.Stash(snapshot)
	replacement, err := session.NewPostgresStore(ctx, databaseURL, "")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { replacement.Close() })
	if scanload.Adopt[session.ScanItem]() != nil {
		t.Fatal("the store did not adopt the stashed snapshot")
	}
	cold, err := session.NewPostgresStore(ctx, databaseURL, "")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { cold.Close() })
	want := map[string]string{"ses_kept": "ready", "ses_updated": "applied", "ses_new": "ready", "ses_late": "late"}
	for name, store := range map[string]*session.Store{"adopted": replacement, "cold": cold} {
		got := states(store)
		if fmt.Sprint(sorted(got)) != fmt.Sprint(sorted(want)) {
			t.Fatalf("%s store = %v, want %v", name, got, want)
		}
	}
}

func sorted(values map[string]string) []string {
	out := make([]string, 0, len(values))
	for key, value := range values {
		out = append(out, key+"="+value)
	}
	sort.Strings(out)
	return out
}
