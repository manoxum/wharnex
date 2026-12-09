package terminalinit

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestWindowsBashSelection(t *testing.T) {
	dir := t.TempDir()
	bash := filepath.Join(dir, "bash.exe")
	if err := os.WriteFile(bash, []byte("fixture"), 0600); err != nil {
		t.Fatal(err)
	}
	selected, err := FindWindowsBash([]string{"", filepath.Join(dir, "missing", "bash.exe"), bash})
	if err != nil || selected != bash {
		t.Fatalf("selected %q: %v", selected, err)
	}
	if _, err := FindWindowsBash([]string{filepath.Join(dir, "wrong.exe"), bash}); err == nil {
		t.Fatal("invalid explicit shell silently fell back")
	}
	if _, err := FindWindowsBash([]string{""}); err == nil {
		t.Fatal("missing Git Bash accepted")
	}
	if !IsBashShell(bash) {
		t.Fatal("Windows Bash did not get project history init")
	}
}

func TestConfiguredNativeShellFailsActionablyInsteadOfUsingAnotherShell(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("Unix executable selection")
	}
	t.Setenv("WHARNEX_TERMINAL_SHELL", filepath.Join(t.TempDir(), "missing"))
	if _, err := ResolveShell(); err == nil {
		t.Fatal("invalid configured shell silently ignored")
	}
	t.Setenv("WHARNEX_TERMINAL_SHELL", "/bin/sh")
	if shell, err := ResolveShell(); err != nil || shell != "/bin/sh" {
		t.Fatalf("selected %q: %v", shell, err)
	}
}
