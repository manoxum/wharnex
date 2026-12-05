package workspacefs

import (
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestEditorListsAndCopiesRealSubmoduleSourceUnderVendor(t *testing.T) {
	source, root := t.TempDir(), t.TempDir()
	git := func(at string, args ...string) {
		t.Helper()
		all := append([]string{"-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", "-C", at}, args...)
		if out, err := exec.Command("git", all...).CombinedOutput(); err != nil {
			t.Fatalf("fixture git: %v %s", err, out)
		}
	}
	if err := os.WriteFile(filepath.Join(source, "button.ts"), []byte("export const button = 1\n"), 0644); err != nil {
		t.Fatal(err)
	}
	git(source, "init", "-q", "-b", "main")
	git(source, "add", ".")
	git(source, "commit", "-q", "-m", "fixture")
	git(root, "init", "-q", "-b", "main")
	git(root, "-c", "protocol.file.allow=always", "submodule", "add", "-q", source, "vendor/ui")
	git(root, "add", ".")
	git(root, "commit", "-q", "-m", "fixture")
	entries, err := List(root)
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, entry := range entries {
		if entry.Path == "vendor/ui/button.ts" {
			found = true
		}
		if entry.Path == "vendor/ui/.git" {
			t.Fatal("exposed Git metadata")
		}
	}
	if !found {
		t.Fatal("submodule file missing from Explorer")
	}
	if _, err := Read(root, "vendor/ui/button.ts"); err != nil {
		t.Fatal(err)
	}
	if err := Copy(root, "vendor/ui/button.ts", "vendor/ui/button copy.ts"); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(root, "secrets"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "secrets/other.txt"), []byte("fixture secret"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := Read(root, "secrets/other.txt"); err == nil {
		t.Fatal("read protected directory content")
	}
	if err := Copy(root, "secrets/other.txt", "exposed.txt"); err == nil {
		t.Fatal("copied protected directory content")
	}
}
