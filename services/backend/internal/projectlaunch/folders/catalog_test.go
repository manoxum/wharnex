package folders

import (
	"os"
	"path/filepath"
	"testing"
)

func TestBrowseContainsOnlyVisibleDirectoriesAndConfinesSymlinks(t *testing.T) {
	home := t.TempDir()
	for _, name := range []string{"Projects", ".ssh"} {
		if err := os.Mkdir(filepath.Join(home, name), 0700); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(home, "document.txt"), []byte("private"), 0600); err != nil {
		t.Fatal(err)
	}
	outside := t.TempDir()
	if err := os.Symlink(outside, filepath.Join(home, "linked")); err != nil {
		t.Fatal(err)
	}
	result, err := Browse(home, "")
	if err != nil || result.Path != home || result.Parent != "" || len(result.Entries) != 1 || result.Entries[0].Name != "Projects" {
		t.Fatalf("unexpected directory listing: %+v, %v", result, err)
	}
	for _, path := range []string{outside, filepath.Join(home, "linked"), filepath.Join(home, ".ssh")} {
		if _, err := Browse(home, path); err == nil {
			t.Errorf("accepted restricted folder %s", path)
		}
	}
	child, err := Browse(home, filepath.Join(home, "Projects"))
	if err != nil || child.Parent != home {
		t.Fatalf("parent navigation: %+v %v", child, err)
	}
}
