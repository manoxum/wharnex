package projectstate

import (
	"os"
	"path/filepath"
	"testing"
)

func writeLegacy(t *testing.T, project string, files ...string) string {
	t.Helper()
	legacy := filepath.Join(project, ".harness")
	for _, name := range files {
		file := filepath.Join(legacy, name)
		if err := os.MkdirAll(filepath.Dir(file), 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte("1"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	return legacy
}

func TestForeignLogsAndLocksDoNotBlockOwnedExternalState(t *testing.T) {
	for _, deferred := range []string{"0", "1"} {
		_, project := fixture(t)
		state, err := Ensure(project)
		if err != nil {
			t.Fatal(err)
		}
		legacy := writeLegacy(t, project, "logs/launcher.log", "run/launcher.lock")
		t.Setenv(deferMigrationEnv, deferred)
		for _, resolve := range []func(string) (string, error){Location, Ensure} {
			if got, err := resolve(project); err != nil || got != state {
				t.Fatalf("defer=%s: got %q %v, want %s", deferred, got, err, state)
			}
		}
		for _, name := range []string{"logs/launcher.log", "run/launcher.lock"} {
			if _, err := os.Stat(filepath.Join(legacy, name)); err != nil {
				t.Fatalf("changed another tool's files: %v", err)
			}
		}
	}
}

func TestDurableOrLiveLegacyStateStillConflicts(t *testing.T) {
	for _, name := range []string{"terminal/history", "cli-attachments/a", "state/sessions.json", "env", "logs", "run/electron.pid", "unknown/file"} {
		t.Run(name, func(t *testing.T) {
			_, project := fixture(t)
			if _, err := Ensure(project); err != nil {
				t.Fatal(err)
			}
			legacy := writeLegacy(t, project, name)
			for _, deferred := range []string{"0", "1"} {
				t.Setenv(deferMigrationEnv, deferred)
				if _, err := Ensure(project); err == nil {
					t.Fatal("ignored conflicting legacy state")
				}
			}
			if _, err := os.Stat(filepath.Join(legacy, name)); err != nil {
				t.Fatal("changed legacy state")
			}
		})
	}
}
