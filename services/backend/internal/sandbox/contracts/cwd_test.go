package contracts

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWorkspaceCwdKeepsTraversalAndSymlinksInsideTheWorkspace(t *testing.T) {
	root := t.TempDir()
	child := filepath.Join(root, "source")
	if err := os.Mkdir(child, 0700); err != nil {
		t.Fatal(err)
	}
	for _, cwd := range []string{"", ".", "source"} {
		got, err := Cwd(root, cwd)
		want := root
		if cwd == "source" {
			want = child
		}
		if err != nil || got != want {
			t.Fatalf("Cwd(%q) = %q, %v; want %q", cwd, got, err, want)
		}
	}
	for _, cwd := range []string{"../outside", "source/../../outside", "missing"} {
		if got, err := Cwd(root, cwd); err == nil {
			t.Fatalf("Cwd(%q) escaped or accepted a missing directory: %q", cwd, got)
		}
	}
	outside := t.TempDir()
	if err := os.Symlink(outside, filepath.Join(root, "escape")); err != nil {
		t.Skipf("host cannot create a test symlink: %v", err)
	}
	if got, err := Cwd(root, "escape"); err == nil {
		t.Fatalf("Cwd accepted a symlink escape: %q", got)
	}
}
