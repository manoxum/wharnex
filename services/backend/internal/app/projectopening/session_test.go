package projectopening

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"kernl.local/harness/backend/internal/domain"
)

func TestRestoreMigratesStateAndKeepsConversation(t *testing.T) {
	t.Setenv("WHARNEX_DEFER_PROJECT_STATE_MIGRATION", "0")
	home, project := t.TempDir(), t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)
	legacy := filepath.Join(project, ".harness")
	if err := os.Mkdir(legacy, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(legacy, "retained"), []byte("history"), 0o600); err != nil {
		t.Fatal(err)
	}
	session := domain.Session{ID: "conversation", ProjectPath: project, State: "ready"}
	reconciled := false
	restored, err := Load(session.ID, func(id string) (domain.Session, error) {
		if id != session.ID {
			t.Fatal(id)
		}
		return session, nil
	}, func() { reconciled = true })
	if err != nil || !reconciled || restored.ID != session.ID || restored.State != session.State {
		t.Fatalf("restore: %+v %v", restored, err)
	}
	external := filepath.Join(home, ".wharnex", filepath.Base(project), "retained")
	if data, err := os.ReadFile(external); err != nil || string(data) != "history" {
		t.Fatalf("lost state: %s %v", data, err)
	}
	if _, err := os.Lstat(legacy); !os.IsNotExist(err) {
		t.Fatal("legacy runtime remains")
	}
}

func TestMissingProjectArchiveAndStoreFailuresRemainReadable(t *testing.T) {
	archived := domain.Session{ID: "archive", ProjectPath: filepath.Join(t.TempDir(), "missing")}
	actual, err := Load("archive", func(string) (domain.Session, error) { return archived, nil }, func() {})
	if err != nil || actual.ID != archived.ID {
		t.Fatalf("lost archive: %+v %v", actual, err)
	}
	missing := errors.New("missing session")
	if _, err := Load("missing", func(string) (domain.Session, error) { return domain.Session{}, missing }, func() {}); !errors.Is(err, missing) {
		t.Fatal(err)
	}
}
