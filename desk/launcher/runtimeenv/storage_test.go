package runtimeenv

import (
	"os"
	"path/filepath"
	"testing"
)

func TestNativeStorageKeepsOldClusterUntilVerifiedMigration(t *testing.T) {
	data := t.TempDir()
	if got := DatabaseEngine(data, nil); got != "sqlite" {
		t.Fatal(got)
	}
	if err := os.Mkdir(filepath.Join(data, "postgres"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(data, "postgres", "PG_VERSION"), []byte("17"), 0600); err != nil {
		t.Fatal(err)
	}
	if got := DatabaseEngine(data, map[string]string{"WHARNEX_DATABASE_ENGINE": "sqlite"}); got != "postgres" {
		t.Fatal("unverified cutover lost the old cluster")
	}
	file := filepath.Join(data, "state", "wharnex.sqlite")
	os.Mkdir(filepath.Dir(file), 0700)
	os.WriteFile(file, []byte("fixture"), 0600)
	if got := DatabaseEngine(data, nil); got != "postgres" {
		t.Fatal("file alone authorized cutover")
	}
	os.WriteFile(file+".migration.json", []byte(`{"version":1,"verified":true}`), 0600)
	if got := DatabaseEngine(data, nil); got != "sqlite" {
		t.Fatal(got)
	}
	os.Remove(file)
	if got := DatabaseEngine(data, nil); got != "sqlite" {
		t.Fatal("missing SQLite file silently rolled back to stale PostgreSQL")
	}
}
