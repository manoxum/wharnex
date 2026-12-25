package sqlitecontracts_test

import (
	"path/filepath"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/session"
)

func TestSQLiteForgottenProjectSurvivesRestart(t *testing.T) {
	address := persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite"))
	open := func() *session.Store {
		store, err := session.NewSQLStore(t.Context(), address, "")
		if err != nil {
			t.Fatal(err)
		}
		return store
	}
	store := open()
	for range 2 {
		if err := store.ForgetProject("/work/gone", time.Now().UTC()); err != nil {
			t.Fatal(err)
		}
	}
	store.Close()
	store = open()
	if forgotten, err := store.ForgottenProjects(); err != nil || !forgotten["/work/gone"] {
		t.Fatalf("forgotten = %v, %v", forgotten, err)
	}
	if err := store.RestoreProject("/work/gone"); err != nil {
		t.Fatal(err)
	}
	if forgotten, err := store.ForgottenProjects(); err != nil || len(forgotten) != 0 {
		t.Fatalf("after restore = %v, %v", forgotten, err)
	}
	store.Close()
}
