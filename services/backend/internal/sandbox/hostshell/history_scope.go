package hostshell

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"kernl.local/harness/backend/internal/sandbox/terminalinit"
)

const wharnexTerminalHistoryDirName = "wharnex"

func prepareWharnexTerminalHistory() (string, error) {
	root, err := wharnexTerminalHistoryRoot()
	if err != nil {
		return "", err
	}
	if root == "" {
		return "", nil
	}
	dir, err := prepareTerminalHistoryDirectory(root)
	if err != nil {
		return "", err
	}
	dir = filepath.Join(dir, wharnexTerminalHistoryDirName)
	if info, err := os.Lstat(dir); err == nil {
		if info.Mode()&os.ModeSymlink != 0 || !info.IsDir() {
			return "", fmt.Errorf("Wharnex terminal history directory %q must be a real directory", dir)
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return "", fmt.Errorf("inspect Wharnex terminal history directory: %w", err)
	} else if err := os.Mkdir(dir, 0o700); err != nil {
		return "", fmt.Errorf("prepare Wharnex terminal history directory: %w", err)
	}
	if err := os.Chmod(dir, 0o700); err != nil {
		return "", fmt.Errorf("secure Wharnex terminal history directory: %w", err)
	}
	return prepareTerminalHistoryFile(dir, "commands", "Wharnex")
}

func wharnexTerminalHistoryRoot() (string, error) {
	root := strings.TrimSpace(os.Getenv("WHARNESS_ROOT"))
	if root == "" {
		return "", nil
	}
	absolute, err := filepath.Abs(root)
	if err != nil {
		return "", fmt.Errorf("resolve Wharnex root for terminal history: %w", err)
	}
	return filepath.Clean(absolute), nil
}

func prepareTerminalSessionHistory(historyDir, terminalID string) (string, error) {
	name := ".session-" + SessionName(terminalID)
	return prepareTerminalHistoryFile(historyDir, name, "terminal session")
}

func terminalEnvironment(base []string, projectHistoryFile, wharnexHistoryFile, sessionHistoryFile string) []string {
	env := append([]string(nil), base...)
	osHistoryFile := terminalinit.EnvironmentValue(base, "HISTFILE")
	for key, value := range map[string]string{
		"TERM":                     "xterm-256color",
		"COLORTERM":                "truecolor",
		"HISTFILE":                 filepath.ToSlash(projectHistoryFile),
		"WHARNEX_PROJECT_HISTFILE": filepath.ToSlash(projectHistoryFile),
		"WHARNEX_GLOBAL_HISTFILE":  filepath.ToSlash(wharnexHistoryFile),
		"WHARNEX_SESSION_HISTFILE": filepath.ToSlash(sessionHistoryFile),
		"WHARNEX_OS_HISTFILE":      osHistoryFile,
	} {
		env = terminalinit.ReplaceEnvironmentValue(env, key, value)
	}
	return env
}

func SessionName(value string) string {
	value = strings.Map(func(r rune) rune {
		if r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '_' || r == '-' {
			return r
		}
		return '-'
	}, value)
	if value == "" {
		return "session"
	}
	return value
}
