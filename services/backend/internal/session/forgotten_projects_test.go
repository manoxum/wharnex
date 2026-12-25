package session

import (
	"path/filepath"
	"testing"
	"time"
)

func TestForgottenProjectsPersistAndRestore(t *testing.T) {
	state := filepath.Join(t.TempDir(), "sessions.json")
	store, err := NewPersistentStore(state)
	if err != nil {
		t.Fatal(err)
	}
	assertForgetAndRestore(t, store, func() *Store {
		reloaded, err := NewPersistentStore(state)
		if err != nil {
			t.Fatal(err)
		}
		return reloaded
	})
}

func assertForgetAndRestore(t *testing.T, store *Store, reload func() *Store) {
	t.Helper()
	if err := store.ForgetProject("relative", time.Now()); err == nil {
		t.Fatal("relative path accepted")
	}
	for range 2 {
		if err := store.ForgetProject("/work/gone/", time.Now().UTC()); err != nil {
			t.Fatal(err)
		}
	}
	store = reload()
	if forgotten, err := store.ForgottenProjects(); err != nil || len(forgotten) != 1 || !forgotten["/work/gone"] {
		t.Fatalf("forgotten = %v, %v", forgotten, err)
	}
	if err := store.RestoreProject("/work/gone"); err != nil {
		t.Fatal(err)
	}
	if forgotten, err := reload().ForgottenProjects(); err != nil || len(forgotten) != 0 {
		t.Fatalf("restored = %v, %v", forgotten, err)
	}
}
