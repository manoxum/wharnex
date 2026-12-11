package projectstate

import (
	"os"
	"path/filepath"
	"sync"
	"testing"
)

func fixture(t *testing.T) (string, string) {
	t.Helper()
	t.Setenv(deferMigrationEnv, "0")
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)
	project := filepath.Join(t.TempDir(), "project")
	if err := os.Mkdir(project, 0o700); err != nil {
		t.Fatal(err)
	}
	return home, project
}

func TestInitializeAndReopenOutsideProject(t *testing.T) {
	home, project := fixture(t)
	first, err := Ensure(project)
	if err != nil {
		t.Fatal(err)
	}
	if want := filepath.Join(home, ".wharnex", "project"); first != want {
		t.Fatalf("got %s, want %s", first, want)
	}
	second, err := Ensure(project)
	if err != nil || second != first {
		t.Fatalf("reopen: %q %v", second, err)
	}
	if _, err := os.Stat(filepath.Join(project, ".harness")); !os.IsNotExist(err) {
		t.Fatal("created project-local state")
	}
	info, _ := os.Stat(first)
	if info.Mode().Perm() != 0o700 {
		t.Fatalf("state permissions: %v", info.Mode())
	}
}

func TestMigratePreservesDataAndRemovesLegacyTree(t *testing.T) {
	_, project := fixture(t)
	legacy := filepath.Join(project, ".harness")
	if err := os.MkdirAll(filepath.Join(legacy, "terminal"), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(legacy, "terminal", "history"), []byte("retained"), 0o600); err != nil {
		t.Fatal(err)
	}
	state, err := Ensure(project)
	if err != nil {
		t.Fatal(err)
	}
	if data, err := os.ReadFile(filepath.Join(state, "terminal", "history")); err != nil || string(data) != "retained" {
		t.Fatalf("lost history: %q %v", data, err)
	}
	if _, err := os.Lstat(legacy); !os.IsNotExist(err) {
		t.Fatal("legacy tree remains")
	}
	if _, err := Ensure(project); err != nil {
		t.Fatal(err)
	}
}

func TestSameNamedProjectsNeverShareState(t *testing.T) {
	_, first := fixture(t)
	second := filepath.Join(t.TempDir(), "project")
	if err := os.Mkdir(second, 0o700); err != nil {
		t.Fatal(err)
	}
	a, err := Ensure(first)
	if err != nil {
		t.Fatal(err)
	}
	b, err := Ensure(second)
	if err != nil || a == b {
		t.Fatalf("shared state: %s %s %v", a, b, err)
	}
	if again, err := Ensure(second); err != nil || again != b {
		t.Fatalf("unstable collision resolution: %s %v", again, err)
	}
}

func TestInitializationRejectsUnsafeDirectories(t *testing.T) {
	for _, component := range []string{".wharnex", ".wharnex/project", ".harness"} {
		t.Run(component, func(t *testing.T) {
			home, project := fixture(t)
			target := filepath.Join(home, component)
			if component == ".harness" {
				target = filepath.Join(project, component)
			}
			if err := os.MkdirAll(filepath.Dir(target), 0o700); err != nil {
				t.Fatal(err)
			}
			outside := t.TempDir()
			if err := os.Symlink(outside, target); err != nil {
				t.Skip(err)
			}
			if _, err := Ensure(project); err == nil {
				t.Fatal("accepted symlink")
			}
			entries, _ := os.ReadDir(outside)
			if len(entries) != 0 {
				t.Fatal("wrote outside state")
			}
		})
	}
}

func TestConflictingLegacyStateIsPreserved(t *testing.T) {
	_, project := fixture(t)
	if _, err := Ensure(project); err != nil {
		t.Fatal(err)
	}
	legacy := filepath.Join(project, ".harness")
	if err := os.Mkdir(legacy, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(legacy, "state"), []byte("keep"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := Ensure(project); err == nil {
		t.Fatal("merged conflicting trees")
	}
	if data, _ := os.ReadFile(filepath.Join(legacy, "state")); string(data) != "keep" {
		t.Fatal("destroyed legacy state")
	}
}

func TestConcurrentInitializersConverge(t *testing.T) {
	_, project := fixture(t)
	var workers sync.WaitGroup
	for i := 0; i < 8; i++ {
		workers.Add(1)
		go func() {
			defer workers.Done()
			if _, err := Ensure(project); err != nil {
				t.Error(err)
			}
		}()
	}
	workers.Wait()
}
