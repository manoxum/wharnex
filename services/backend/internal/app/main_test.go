package app

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// Project state lives under the home directory. The tests get one of their
// own: with the operator's, every run left hundreds of entries in the real
// ~/.wharnex until project resolution refused to scan it.
func TestMain(m *testing.M) {
	os.Exit(runWithPrivateHome(m))
}

func runWithPrivateHome(m *testing.M) int {
	home, err := os.MkdirTemp("", "wharnex-app-home-")
	if err != nil {
		fmt.Fprintln(os.Stderr, "create test home:", err)
		return 1
	}
	defer os.RemoveAll(home)
	// Tools started by the tests keep their shared caches.
	for _, name := range []string{"GOCACHE", "GOMODCACHE", "GOPATH"} {
		if value, err := exec.Command("go", "env", name).Output(); err == nil && os.Getenv(name) == "" {
			os.Setenv(name, strings.TrimSpace(string(value)))
		}
	}
	identity := "[user]\n\tname = Tester\n\temail = test@example.invalid\n"
	if err := os.WriteFile(filepath.Join(home, ".gitconfig"), []byte(identity), 0o600); err != nil {
		fmt.Fprintln(os.Stderr, "write test Git identity:", err)
		return 1
	}
	os.Setenv("HOME", home)
	return m.Run()
}
