package editorhistory

import (
	"crypto/sha256"
	"fmt"
	"os"
	"testing"
	"time"
)

func snapshot(content string) Snapshot {
	return Snapshot{Content: content, SHA256: fmt.Sprintf("%x", sha256.Sum256([]byte(content)))}
}

func TestLocalVersionsPersistAndDeduplicateConsecutiveSaves(t *testing.T) {
	root := t.TempDir()
	store := New(root)
	if err := store.Record("/project", "file.txt", snapshot("old"), snapshot("new"), snapshot("new"), snapshot("old")); err != nil {
		t.Fatal(err)
	}
	store = New(root)
	page, err := store.List("/project", "file.txt", "")
	if err != nil || len(page.Versions) != 3 {
		t.Fatalf("page=%#v err=%v", page, err)
	}
	for index, want := range []string{"old", "new", "old"} {
		version := page.Versions[index]
		content, err := store.Read("/project", "file.txt", version.ID, 1024)
		if err != nil || content != want {
			t.Fatalf("version %d=%q err=%v, want %q", index, content, err, want)
		}
	}
	id := page.Versions[0].ID
	if _, err := store.Read("/other", "file.txt", id, 1024); !os.IsNotExist(err) {
		t.Fatalf("version accessible in another project: %v", err)
	}
	if _, err := store.Read("/project", "file.txt", "../retention-days", 1024); err == nil {
		t.Fatal("invalid version ID accepted")
	}
}

func TestRetentionSweepsExpiredVersionsAndPersistsSettings(t *testing.T) {
	root := t.TempDir()
	store := New(root)
	now := time.Date(2026, 12, 8, 10, 0, 0, 0, time.UTC)
	store.now = func() time.Time { return now }
	if err := store.SetRetentionDays(2); err != nil {
		t.Fatal(err)
	}
	if err := store.Record("/project", "file.txt", snapshot("expired")); err != nil {
		t.Fatal(err)
	}
	old, err := store.List("/project", "file.txt", "")
	if err != nil || len(old.Versions) != 1 {
		t.Fatalf("old page=%#v err=%v", old, err)
	}
	now = now.AddDate(0, 0, 3)
	if err := store.Record("/project", "file.txt", snapshot("kept")); err != nil {
		t.Fatal(err)
	}
	if err := store.Sweep(); err != nil {
		t.Fatal(err)
	}
	page, err := store.List("/project", "file.txt", "")
	if err != nil || len(page.Versions) != 1 {
		t.Fatalf("page=%#v err=%v", page, err)
	}
	if _, err := os.Stat(store.directory("/project", "file.txt") + "/" + old.Versions[0].ID); !os.IsNotExist(err) {
		t.Fatalf("expired snapshot still exists: %v", err)
	}
	if days, err := New(root).RetentionDays(); err != nil || days != 2 {
		t.Fatalf("retention=%d err=%v", days, err)
	}
}
