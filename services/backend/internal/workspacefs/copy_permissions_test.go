//go:build unix

package workspacefs

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"testing"
)

// Umask is process-global, so exercise it in a subprocess without affecting
// other tests or using parallel-unsafe changes in the test runner.
func TestCopyPermissionsWithRestrictiveUmask(t *testing.T) {
	const helper = "WHARNEX_TEST_COPY_UMASK"
	if os.Getenv(helper) != "1" {
		command := exec.Command(os.Args[0], "-test.run=^TestCopyPermissionsWithRestrictiveUmask$")
		command.Env = append(os.Environ(), helper+"=1")
		if output, err := command.CombinedOutput(); err != nil {
			t.Fatalf("restrictive umask regression: %v\n%s", err, output)
		}
		return
	}
	syscall.Umask(0o077)
	root := t.TempDir()
	source := filepath.Join(root, "source")
	if err := os.Mkdir(source, 0o700); err != nil {
		t.Fatal(err)
	}
	for name, mode := range map[string]os.FileMode{"tool.sh": 0o751, "private.txt": 0o600} {
		path := filepath.Join(source, name)
		if err := os.WriteFile(path, []byte("original"), 0o600); err != nil {
			t.Fatal(err)
		}
		if err := os.Chmod(path, mode); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Chmod(source, 0o550); err != nil {
		t.Fatal(err)
	}
	defer os.Chmod(source, 0o700)
	if err := Copy(root, "source", "copy"); err != nil {
		t.Fatal(err)
	}
	defer os.Chmod(filepath.Join(root, "copy"), 0o700)
	for name, mode := range map[string]os.FileMode{"copy": 0o550, "copy/tool.sh": 0o751, "copy/private.txt": 0o600} {
		info, err := os.Stat(filepath.Join(root, name))
		if err != nil {
			t.Fatal(err)
		}
		if info.Mode().Perm() != mode {
			t.Fatalf("%s permissions = %o, want %o", name, info.Mode().Perm(), mode)
		}
	}
}
