package workspaceediting

import (
	"os"
	"path/filepath"
	"testing"

	"kernl.local/harness/backend/internal/editorhistory"
	"kernl.local/harness/backend/internal/workspacefs"
)

func TestSaveRecordsOnlySuccessfulNonSecretVersions(t *testing.T) {
	project := t.TempDir()
	history := editorhistory.New(t.TempDir())
	target := Targets{Project: project, Publish: func(string, map[string]any) {}}
	editing := NewHistory(history, nil)
	for _, path := range []string{"file.txt", ".env"} {
		if err := os.WriteFile(filepath.Join(project, path), []byte("initial"), 0600); err != nil {
			t.Fatal(err)
		}
		base, err := workspacefs.Read(project, path)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := editing.Save(target, path, "updated", base.SHA256); err != nil {
			t.Fatal(err)
		}
		if _, err := editing.Save(target, path, "stale", base.SHA256); err == nil {
			t.Fatal("stale write succeeded")
		}
		page, err := history.List(project, path, "")
		if err != nil {
			t.Fatal(err)
		}
		want := 2
		if path == ".env" {
			want = 0
		}
		if len(page.Versions) != want {
			t.Fatalf("%s: got %d versions, want %d", path, len(page.Versions), want)
		}
	}
}

func TestSaveWithOldVersionCannotRecreateDeletedFile(t *testing.T) {
	project := t.TempDir()
	path := filepath.Join(project, "deleted.txt")
	if err := os.WriteFile(path, []byte("initial"), 0600); err != nil {
		t.Fatal(err)
	}
	base, err := workspacefs.Read(project, "deleted.txt")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	target := Targets{Project: project, Publish: func(string, map[string]any) {}}
	var editing *History
	if _, err := editing.Save(target, "deleted.txt", "updated", base.SHA256); err == nil {
		t.Fatal("the optimistic save recreated a deleted file")
	}
}
