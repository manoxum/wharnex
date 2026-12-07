package workspacefs

import (
	"fmt"
	"kernl.local/harness/backend/internal/contextbundle"
	"os"
	"path/filepath"
	"testing"
)

func TestGeneratedVisibilityAndEditorBoundary(t *testing.T) {
	root := t.TempDir()
	put := func(name string) {
		t.Helper()
		target := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(target), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(target, []byte("hello"), 0644); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"src/main.ts", "dist/index.js", "build/main.js", "dist/secrets/key.txt", "dist/.git/config", "dist/credentials.json", "dist/token.key", "dist/bundle.zip", "dist/private/hidden.txt", "node_modules/pkg/index.js"} {
		put(name)
	}
	if err := os.WriteFile(filepath.Join(root, ".harnessignore"), []byte("dist/private/\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join(root, "src"), filepath.Join(root, "dist/link")); err != nil {
		t.Fatal(err)
	}
	defaults, err := List(root)
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range defaults {
		if entry.Path == "dist" || entry.Path == "build" {
			t.Fatal("generated directories visible by default")
		}
	}
	listing, err := ListVisible(root, []string{"dist", "secrets", ".git", "node_modules"})
	if err != nil {
		t.Fatal(err)
	}
	found := map[string]bool{}
	for _, entry := range listing.Files {
		found[entry.Path] = true
	}
	if !found["dist/index.js"] || !found["src/main.ts"] {
		t.Fatalf("missing visible files: %v", found)
	}
	for _, name := range []string{"build", "dist/secrets", "dist/.git", "dist/credentials.json", "dist/token.key", "dist/bundle.zip", "dist/private", "dist/link", "node_modules"} {
		if found[name] {
			t.Errorf("revealed protected or unselected path %s", name)
		}
	}
	file, err := Read(root, "dist/index.js")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := Write(root, file.Path, "updated", file.SHA256); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"dist/secrets/key.txt", "dist/.git/config", "dist/credentials.json", "dist/private/hidden.txt", "dist/link/main.ts", "../outside"} {
		if _, err := Read(root, name); err == nil {
			t.Errorf("read admitted %s", name)
		}
	}
	if !contextbundle.ShouldIgnore("dist", true) {
		t.Fatal("generated context boundary changed")
	}
	if _, err := CreateFile(root, "dist/new.js"); err == nil {
		t.Fatal("file management policy changed")
	}
}

func TestGeneratedListingIsBounded(t *testing.T) {
	root := t.TempDir()
	if err := os.Mkdir(filepath.Join(root, "dist"), 0755); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 5001; i++ {
		if err := os.WriteFile(filepath.Join(root, "dist", fmt.Sprintf("%05d.js", i)), nil, 0644); err != nil {
			t.Fatal(err)
		}
	}
	listing, err := ListVisible(root, []string{"dist"})
	if err != nil {
		t.Fatal(err)
	}
	if !listing.Truncated || len(listing.Files) != 5000 {
		t.Fatalf("unbounded listing: %d %v", len(listing.Files), listing.Truncated)
	}
}
