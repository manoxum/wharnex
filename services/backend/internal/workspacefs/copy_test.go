package workspacefs

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestCopyFilesAndFoldersPreservesBytesAndDoesNotOverwrite(t *testing.T) {
	root := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, "src/nested"), 0755); err != nil {
		t.Fatal(err)
	}
	payload := []byte{0, 1, 2, 255, 0, 42}
	source := filepath.Join(root, "src/nested/tool.bin")
	if err := os.WriteFile(source, payload, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(source, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := Copy(root, "src", "src copy"); err != nil {
		t.Fatal(err)
	}
	actual, err := os.ReadFile(filepath.Join(root, "src copy/nested/tool.bin"))
	if err != nil || !bytes.Equal(actual, payload) {
		t.Fatalf("binary copy failed: %v", err)
	}
	info, err := os.Stat(filepath.Join(root, "src copy/nested/tool.bin"))
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != 0o755 {
		t.Fatal("executable mode was lost")
	}
	if err := Copy(root, "src/nested/tool.bin", "standalone.bin"); err != nil {
		t.Fatal(err)
	}
	if err := Copy(root, "src/nested/tool.bin", "standalone.bin"); err == nil {
		t.Fatal("overwrote existing destination")
	}
	if err := Copy(root, "src", "src/nested/recursive"); err == nil {
		t.Fatal("allowed recursive self-copy")
	}
}
func TestCopyPreflightRejectsSymlinksSecretsAndEscapesWithoutPartialDestination(t *testing.T) {
	root := t.TempDir()
	if err := os.Mkdir(filepath.Join(root, "src"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "src/visible.txt"), []byte("fixture"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(t.TempDir(), filepath.Join(root, "src/link")); err != nil {
		t.Fatal(err)
	}
	if err := Copy(root, "src", "copy"); err == nil {
		t.Fatal("accepted symlink")
	}
	if _, err := os.Stat(filepath.Join(root, "copy")); !os.IsNotExist(err) {
		t.Fatal("preflight left a partial destination")
	}
	if err := os.WriteFile(filepath.Join(root, ".env"), []byte("fixture secret"), 0600); err != nil {
		t.Fatal(err)
	}
	for _, pair := range [][2]string{{".env", "public.txt"}, {"src/visible.txt", "../outside.txt"}, {"../outside.txt", "copy.txt"}} {
		if err := Copy(root, pair[0], pair[1]); err == nil {
			t.Fatalf("accepted unsafe copy %v", pair)
		}
	}
}
