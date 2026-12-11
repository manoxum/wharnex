package projectstate

import (
	"os"
	"path/filepath"
	"testing"
)

func TestRenamedProjectRetainsStateButCopiesCannotClaimIt(t *testing.T) {
	_, project := fixture(t)
	if filesystemIdentity(project) == "" {
		t.Skip("filesystem has no stable creation identity")
	}
	state, err := Ensure(project)
	if err != nil {
		t.Fatal(err)
	}
	moved := filepath.Join(filepath.Dir(project), "renamed")
	if err := os.Rename(project, moved); err != nil {
		t.Fatal(err)
	}
	located, err := Location(moved)
	if err != nil || located != state {
		t.Fatalf("lost moved state: %s %v", located, err)
	}
	if _, err := Ensure(moved); err != nil {
		t.Fatal(err)
	}
	if recorded, err := readIdentity(state); err != nil || recorded != moved {
		t.Fatalf("owner not updated: %s %v", recorded, err)
	}
	if err := os.Mkdir(project, 0o700); err != nil {
		t.Fatal(err)
	}
	other, err := Ensure(project)
	if err != nil || other == state {
		t.Fatalf("new directory claimed moved state: %s %v", other, err)
	}
}

func TestLegacyOwnershipRecordIsRejectedWithoutMovingData(t *testing.T) {
	_, project := fixture(t)
	legacy := filepath.Join(project, ".harness")
	if err := os.Mkdir(legacy, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(legacy, identityFile), []byte("another-project"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := Ensure(project); err == nil {
		t.Fatal("accepted injected ownership record")
	}
	if _, err := os.Stat(legacy); err != nil {
		t.Fatal("moved rejected legacy state")
	}
}

func TestMigrationPreservesUnfinishedSelfEvolution(t *testing.T) {
	_, project := fixture(t)
	dir := filepath.Join(project, ".harness", "self-evolution")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "status"), []byte("phase=restart_pending\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := Ensure(project); err == nil {
		t.Fatal("moved an unfinished worker's state")
	}
	if _, err := os.Stat(dir); err != nil {
		t.Fatal("lost pending state")
	}
}

func TestExistingGlobalDirectoryIsPreservedAndGetsSeparateProjectState(t *testing.T) {
	home, project := fixture(t)
	occupied := filepath.Join(home, ".wharnex", filepath.Base(project))
	if err := os.MkdirAll(occupied, 0o700); err != nil {
		t.Fatal(err)
	}
	original := filepath.Join(occupied, "retained")
	if err := os.WriteFile(original, []byte("account state"), 0o600); err != nil {
		t.Fatal(err)
	}
	state, err := Ensure(project)
	if err != nil || state == occupied {
		t.Fatalf("claimed a global account directory: %s %v", state, err)
	}
	if data, err := os.ReadFile(original); err != nil || string(data) != "account state" {
		t.Fatalf("changed global state: %s %v", data, err)
	}
	if _, err := os.Lstat(filepath.Join(occupied, identityFile)); !os.IsNotExist(err) {
		t.Fatal("wrote ownership into global state")
	}
	if resolved, err := Location(project); err != nil || resolved != state {
		t.Fatalf("unstable state: %s %v", resolved, err)
	}
}
