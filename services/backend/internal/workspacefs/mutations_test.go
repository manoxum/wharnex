package workspacefs

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWorkspaceMutations(t *testing.T) {
	root := t.TempDir()
	if err := CreateDirectory(root, "src"); err != nil {
		t.Fatal(err)
	}
	created, err := CreateFile(root, "src/new.txt")
	if err != nil {
		t.Fatal(err)
	}
	if created.Path != "src/new.txt" {
		t.Fatalf("created path=%q", created.Path)
	}
	if err := Rename(root, "src/new.txt", "src/renamed.txt"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "src", "renamed.txt")); err != nil {
		t.Fatal(err)
	}
	if err := Delete(root, "src"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "src")); !os.IsNotExist(err) {
		t.Fatalf("expected directory to be removed, err=%v", err)
	}
}

func TestWorkspaceMutationsRejectExcludedAndTraversal(t *testing.T) {
	root := t.TempDir()
	if _, err := CreateFile(root, "../escape.txt"); err == nil {
		t.Fatal("expected traversal rejection")
	}
	if err := CreateDirectory(root, ".git"); err == nil {
		t.Fatal("expected protected directory rejection")
	}
	if _, err := CreateFile(root, ".env"); err == nil {
		t.Fatal("expected protected file rejection")
	}
}

func TestWorkspaceRenameRejectsSymlink(t *testing.T) {
	root := t.TempDir()
	outside := t.TempDir()
	if err := os.Symlink(outside, filepath.Join(root, "link")); err != nil {
		t.Fatal(err)
	}
	if err := Rename(root, "link", "renamed"); err == nil {
		t.Fatal("expected symlink rename rejection")
	}
}

func TestWorkspaceDeleteAllowsRevealedGeneratedDirectories(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, ".gitignore"), []byte("/dist/\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	release := filepath.Join(root, "dist", "v1.0.0")
	if err := os.MkdirAll(release, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(release, "update.json"), []byte("{}"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := Rename(root, "dist/v1.0.0", "dist/v1.0.1"); err == nil {
		t.Fatal("rename inside generated output must keep the stricter policy")
	}
	if err := os.WriteFile(filepath.Join(root, "dist", ".env"), []byte("X=1"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := Delete(root, "dist/.env"); err == nil {
		t.Fatal("protected file inside generated output must stay undeletable")
	}
	if err := Delete(root, "dist/v1.0.0"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "dist", "v1.0.0")); !os.IsNotExist(err) {
		t.Fatalf("expected generated release to be removed, err=%v", err)
	}
	if err := CreateDirectory(root, ".git"); err == nil {
		t.Fatal("expected protected directory rejection")
	}
}
