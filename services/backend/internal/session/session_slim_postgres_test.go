package session

import (
	"context"
	"database/sql"
	"fmt"
	"net/url"
	"os"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/domain"
)

// The slim view is stored beside the payload so a restart does not rebuild it from every full record.
func TestPostgresStoresAndBackfillsTheSlimView(t *testing.T) {
	databaseURL := os.Getenv("WHARNESS_TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("WHARNESS_TEST_DATABASE_URL is not configured")
	}
	schema := fmt.Sprintf("session_slim_%d", time.Now().UnixNano())
	admin, err := sql.Open("pgx", databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	defer admin.Close()
	if _, err := admin.Exec(`CREATE SCHEMA ` + schema); err != nil {
		t.Fatal(err)
	}
	defer admin.Exec(`DROP SCHEMA ` + schema + ` CASCADE`)
	testURL, err := url.Parse(databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	query := testURL.Query()
	query.Set("search_path", schema)
	testURL.RawQuery = query.Encode()

	open := func() *Store {
		store, err := NewPostgresStore(context.Background(), testURL.String(), "")
		if err != nil {
			t.Fatal(err)
		}
		return store
	}
	first := open()
	item := domain.Session{ID: "ses_slim_1", ProjectPath: "/work/app", State: "idle", CreatedAt: time.Now().UTC()}
	item.Context.Manifest.SHA256 = "abc123"
	item.Context.Manifest.Files = []domain.ContextFile{{Path: "big.go", SHA256: "f1"}}
	if err := first.Put(item); err != nil {
		t.Fatal(err)
	}
	var stored bool
	if err := first.db.QueryRow(`SELECT slim IS NOT NULL FROM harness_sessions WHERE id = $1`, item.ID).Scan(&stored); err != nil || !stored {
		t.Fatalf("a write must store the slim view: stored=%v err=%v", stored, err)
	}
	first.Close()

	// Restart: the slim view comes from its column, without the manifest's file list.
	second := open()
	got, ok := second.items[item.ID]
	if !ok || got.Context.Manifest.SHA256 != "abc123" || len(got.Context.Manifest.Files) != 0 {
		t.Fatalf("slim view not loaded from its column: %+v", got.Context.Manifest)
	}

	// A row from before the column existed falls back to the projection and is backfilled in the background.
	if _, err := second.db.Exec(`UPDATE harness_sessions SET slim = NULL WHERE id = $1`, item.ID); err != nil {
		t.Fatal(err)
	}
	second.Close()
	third := open()
	defer third.Close()
	if got := third.items[item.ID]; got.Context.Manifest.SHA256 != "abc123" || len(got.Context.Manifest.Files) != 0 {
		t.Fatalf("fallback projection must give the same slim view: %+v", got.Context.Manifest)
	}
	deadline := time.Now().Add(5 * time.Second)
	for {
		var filled bool
		if err := third.db.QueryRow(`SELECT slim IS NOT NULL FROM harness_sessions WHERE id = $1`, item.ID).Scan(&filled); err != nil {
			t.Fatal(err)
		}
		if filled {
			return
		}
		if time.Now().After(deadline) {
			t.Fatal("the slim view was not backfilled")
		}
		time.Sleep(50 * time.Millisecond)
	}
}
