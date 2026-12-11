package projectstate

import (
	"os"
	"path/filepath"
	"testing"
)

func TestBoundLegacyGenerationKeepsOldPathsUntilShutdown(t *testing.T) {
	home, project := fixture(t)
	legacy := filepath.Join(project, ".harness")
	if err := os.Mkdir(legacy, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(legacy, "retained"), []byte("live"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv(deferMigrationEnv, "1")
	for _, resolve := range []func(string) (string, error){Location, Ensure} {
		state, err := resolve(project)
		if err != nil || state != legacy {
			t.Fatalf("lost storage generation: %s %v", state, err)
		}
	}
	if _, err := os.Stat(filepath.Join(home, ".wharnex", "project")); !os.IsNotExist(err) {
		t.Fatal("created a second state tree")
	}
	t.Setenv(deferMigrationEnv, "0")
	state, err := Ensure(project)
	if err != nil || state == legacy {
		t.Fatalf("shutdown did not enable migration: %s %v", state, err)
	}
	if data, err := os.ReadFile(filepath.Join(state, "retained")); err != nil || string(data) != "live" {
		t.Fatalf("lost retained data: %q %v", data, err)
	}
}

func TestDeferredGenerationNeverCreatesLegacyOrCombinesStates(t *testing.T) {
	_, project := fixture(t)
	t.Setenv(deferMigrationEnv, "1")
	state, err := Ensure(project)
	if err != nil {
		t.Fatal(err)
	}
	legacy := filepath.Join(project, ".harness")
	if _, err := os.Lstat(legacy); !os.IsNotExist(err) {
		t.Fatal("created legacy state for a new project")
	}
	if err := os.Mkdir(legacy, 0o700); err != nil {
		t.Fatal(err)
	}
	for _, resolve := range []func(string) (string, error){Location, Ensure} {
		if _, err := resolve(project); err == nil {
			t.Fatal("combined two state trees")
		}
	}
	if _, err := os.Stat(state); err != nil {
		t.Fatal("changed external state")
	}
}

func TestDeferredGenerationRejectsLegacySymlinks(t *testing.T) {
	_, project := fixture(t)
	t.Setenv(deferMigrationEnv, "1")
	if err := os.Symlink(t.TempDir(), filepath.Join(project, ".harness")); err != nil {
		t.Skip(err)
	}
	if _, err := Location(project); err == nil {
		t.Fatal("accepted a legacy symlink")
	}
	if _, err := Ensure(project); err == nil {
		t.Fatal("accepted a legacy symlink")
	}
}
