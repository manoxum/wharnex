package workspacecopy

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strings"
)

func InitializeGit(root string) error {
	if _, err := exec.LookPath("git"); err != nil {
		return errors.New("git executable not found")
	}
	commands := [][]string{
		{"git", "-C", root, "init", "-q"},
		{"git", "-C", root, "add", "-A"},
		{"git", "-C", root, "-c", "user.name=Wharnex", "-c", "user.email=wharness@localhost", "-c", "commit.gpgSign=false", "commit", "-q", "--allow-empty", "-m", "Wharnex sandbox baseline"},
	}
	for _, argv := range commands {
		cmd := exec.Command(argv[0], argv[1:]...)
		cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
		if output, err := cmd.CombinedOutput(); err != nil {
			return fmt.Errorf("%s: %s", strings.Join(argv, " "), strings.TrimSpace(string(output)))
		}
	}
	return nil
}
