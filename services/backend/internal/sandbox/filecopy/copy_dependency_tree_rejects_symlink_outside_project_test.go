package filecopy

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCopyDependencyTreeRejectsSymlinkOutsideProject(t *testing.T) {
	root := t.TempDir()
	external := t.TempDir()
	modules := filepath.Join(root, "node_modules")
	if err := os.MkdirAll(modules, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(external, filepath.Join(modules, "linked-package")); err != nil {
		t.Fatal(err)
	}
	dest := t.TempDir()
	err := Tree(modules, filepath.Join(dest, "node_modules"), root, dest)
	if err == nil || !strings.Contains(err.Error(), "dependency symlink escapes project") {
		t.Fatalf("expected external dependency symlink to be rejected, got %v", err)
	}
}
