package projectcatalog

import (
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/domain"
)

type source struct {
	mu    sync.Mutex
	paths []string
}

func (s *source) set(paths ...string) { s.mu.Lock(); s.paths = paths; s.mu.Unlock() }
func (s *source) list() ([]domain.KnownProjectRef, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	projects := []domain.KnownProjectRef{}
	for _, path := range s.paths {
		projects = append(projects, domain.KnownProjectRef{ProjectPath: path})
	}
	return projects, nil
}

func receive(t *testing.T, updates <-chan []domain.KnownProjectRef, want ...string) {
	t.Helper()
	select {
	case projects := <-updates:
		if len(projects) != len(want) {
			t.Fatalf("projects = %v, want %v", projects, want)
		}
		for i := range want {
			if projects[i].ProjectPath != want[i] {
				t.Fatalf("projects = %v, want %v", projects, want)
			}
		}
	case <-time.After(2 * time.Second):
		t.Fatalf("no update, want %v", want)
	}
}

func TestEverySubscriberSeesProjectsEnterAndLeave(t *testing.T) {
	projects := &source{}
	projects.set("/a")
	hub := NewHub(time.Hour, projects.list)
	first, stopFirst := hub.Subscribe()
	defer stopFirst()
	receive(t, first, "/a")
	second, stopSecond := hub.Subscribe()
	receive(t, second, "/a")

	projects.set("/a", "/b")
	hub.Notify()
	receive(t, first, "/a", "/b")
	receive(t, second, "/a", "/b")

	stopSecond()
	stopSecond()
	projects.set("/b")
	hub.Notify()
	receive(t, first, "/b")
}

func TestIntervalCatchesOutsideChangesAndObserverRestarts(t *testing.T) {
	projects := &source{}
	projects.set("/a")
	hub := NewHub(10*time.Millisecond, projects.list)
	updates, stop := hub.Subscribe()
	receive(t, updates, "/a")
	projects.set()
	receive(t, updates)
	select {
	case extra, open := <-updates:
		t.Fatalf("unchanged list published again: %v open=%v", extra, open)
	case <-time.After(60 * time.Millisecond):
	}
	stop()
	projects.set("/c")
	again, stopAgain := hub.Subscribe()
	defer stopAgain()
	receive(t, again, "/c")
}

func TestFolderRemovedNeedsProof(t *testing.T) {
	home := t.TempDir()
	present := filepath.Join(home, "present")
	if err := os.Mkdir(present, 0o700); err != nil {
		t.Fatal(err)
	}
	unmounted := filepath.Join(home, "disk")
	if err := os.Mkdir(unmounted, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(present, "file"), nil, 0o600); err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]bool{
		present:                                           false,
		filepath.Join(present, "parent", "gone"):          true,
		filepath.Join(home, "gone"):                       true,
		filepath.Join(unmounted, "gone"):                  false,
		filepath.Join(filepath.Dir(home), "outside-home"): false,
		home: false,
	} {
		if got := FolderRemoved(home, path); got != want {
			t.Errorf("FolderRemoved(%s) = %v, want %v", path, got, want)
		}
	}
	if FolderRemoved("", filepath.Join(home, "gone")) {
		t.Error("an unknown home proves nothing")
	}
}
