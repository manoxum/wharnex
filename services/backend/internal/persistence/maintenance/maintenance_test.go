package maintenance

import (
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/persistence/filelease"
	"kernl.local/harness/backend/internal/persistence/schema"
	"path/filepath"
	"testing"
)

func TestLiveBackupPreservesSnapshotAndNeverOverwrites(t *testing.T) {
	file := filepath.Join(t.TempDir(), "app.sqlite")
	db, err := persistence.OpenReady(t.Context(), persistence.SQLiteURL(file))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err = schema.Initialize(t.Context(), db); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`INSERT INTO harness_known_projects(project_path,name)VALUES('/project','before')`); err != nil {
		t.Fatal(err)
	}
	backup := filepath.Join(t.TempDir(), "backup.sqlite")
	if err = Backup(t.Context(), file, backup); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`UPDATE harness_known_projects SET name='after'`); err != nil {
		t.Fatal(err)
	}
	copy, err := persistence.OpenReady(t.Context(), persistence.SQLiteURL(backup))
	if err != nil {
		t.Fatal(err)
	}
	defer copy.Close()
	var name string
	if err = copy.QueryRow(`SELECT name FROM harness_known_projects`).Scan(&name); err != nil || name != "before" {
		t.Fatalf("inconsistent backup: %s %v", name, err)
	}
	if err = Backup(t.Context(), file, backup); err == nil {
		t.Fatal("backup was overwritten")
	}
}
func TestResetRequiresExclusiveRuntimeOwnershipAndPreservesSchema(t *testing.T) {
	file := filepath.Join(t.TempDir(), "app.sqlite")
	db, err := persistence.OpenReady(t.Context(), persistence.SQLiteURL(file))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err = schema.Initialize(t.Context(), db); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`INSERT INTO harness_known_projects(project_path)VALUES('/project')`); err != nil {
		t.Fatal(err)
	}
	owner, err := filelease.Acquire(t.Context(), file, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if err = Reset(t.Context(), file); err == nil {
		t.Fatal("live database reset")
	}
	owner.Release()
	if err = Reset(t.Context(), file); err != nil {
		t.Fatal(err)
	}
	var count int
	if err = db.QueryRow(`SELECT count(*)FROM harness_known_projects`).Scan(&count); err != nil || count != 0 {
		t.Fatal("records not reset")
	}
	if err = db.QueryRow(`SELECT count(*)FROM harness_chat_agent_provider_state`).Scan(&count); err != nil || count != 1 {
		t.Fatal("provider seed lost")
	}
}
