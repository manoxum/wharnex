package persistence_test

import (
	"kernl.local/harness/backend/internal/automationhold"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/uitesting/sessionvault"
	"path/filepath"
	"testing"
	"time"
)

func TestSQLiteHoldsAndEncryptedVaultKeepIdentitiesOnUpsert(t *testing.T) {
	address := persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite"))
	holds, err := automationhold.OpenPostgres(t.Context(), address, automationhold.Catalog{TaskTypes: []string{"BOT_WRITE"}})
	if err != nil {
		t.Fatal(err)
	}
	defer holds.Close()
	first, err := holds.Set(t.Context(), automationhold.Hold{Name: automationhold.TaskHold("BOT_WRITE"), Active: true})
	if err != nil {
		t.Fatal(err)
	}
	first.Active = false
	again, err := holds.Set(t.Context(), first)
	if err != nil || first.UID == "" || first.UID != again.UID {
		t.Fatalf("hold identity changed: %#v %v", again, err)
	}
	vault, err := sessionvault.OpenPostgres(t.Context(), address)
	if err != nil {
		t.Fatal(err)
	}
	defer vault.Close()
	at := time.Now().UTC().Truncate(time.Microsecond)
	item := sessionvault.Snapshot{Project: "/project", EnvironmentID: "local", TestID: "test", Origin: "http://localhost:3000", Sealed: "opaque-ciphertext", Covers: []string{"form"}, Digests: map[string]string{"form": "digest"}, CapturedAt: at, ExpiresAt: at.Add(time.Hour)}
	saved, err := vault.Save(t.Context(), item)
	if err != nil {
		t.Fatal(err)
	}
	item.Sealed = "updated-ciphertext"
	updated, err := vault.Save(t.Context(), item)
	if err != nil || updated.SID != saved.SID {
		t.Fatalf("vault identity changed: %#v %v", updated, err)
	}
	loaded, err := vault.Get(t.Context(), "/project", saved.SID)
	if err != nil || loaded.Sealed != item.Sealed || len(loaded.Covers) != 1 {
		t.Fatalf("vault state lost: %#v %v", loaded, err)
	}
}
