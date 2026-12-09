package storage

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDefaultIsSQLiteButExistingPostgresNeverFallsBack(t *testing.T) {
	file := filepath.Join(t.TempDir(), "sessions.json")
	if got := Address(file, ""); !strings.HasPrefix(got, "sqlite:") {
		t.Fatalf("default: %s", got)
	}
	if err := os.WriteFile(filepath.Join(filepath.Dir(file), "postgres.env"), []byte("fixture"), 0600); err != nil {
		t.Fatal(err)
	}
	if got := Address(file, ""); got != "" {
		t.Fatal("old PostgreSQL installation silently selected an empty SQLite database")
	}
	if got := Address(file, "postgres://configured"); got != "postgres://configured" {
		t.Fatal("explicit PostgreSQL was replaced")
	}
}
