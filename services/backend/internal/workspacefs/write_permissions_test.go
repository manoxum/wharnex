package workspacefs

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWritePreservesExecutableMode(t *testing.T) {
	root := t.TempDir()
	path := filepath.Join(root, "script.sh")
	if err := os.WriteFile(path, []byte("#!/bin/sh\necho old\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	// Creation applies the process umask; establish the mode being preserved.
	if err := os.Chmod(path, 0o755); err != nil {
		t.Fatal(err)
	}
	current, err := Read(root, "script.sh")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := Write(root, "script.sh", "#!/bin/sh\necho new\n", current.SHA256); err != nil {
		t.Fatal(err)
	}
	info, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != 0o755 {
		t.Fatalf("mode changed to %o", info.Mode().Perm())
	}
}

func TestWritePreservesRestrictedPermissions(t *testing.T) {
	for _, mode := range []os.FileMode{0o600, 0o640, 0o700} {
		t.Run(mode.String(), func(t *testing.T) {
			root := t.TempDir()
			path := filepath.Join(root, "document.txt")
			if err := os.WriteFile(path, []byte("old"), 0o600); err != nil {
				t.Fatal(err)
			}
			if err := os.Chmod(path, mode); err != nil {
				t.Fatal(err)
			}
			current, err := Read(root, "document.txt")
			if err != nil {
				t.Fatal(err)
			}
			if _, err := Write(root, "document.txt", "new", current.SHA256); err != nil {
				t.Fatal(err)
			}
			info, err := os.Stat(path)
			if err != nil {
				t.Fatal(err)
			}
			if info.Mode().Perm() != mode {
				t.Fatalf("permissions = %o, want %o", info.Mode().Perm(), mode)
			}
		})
	}
}
