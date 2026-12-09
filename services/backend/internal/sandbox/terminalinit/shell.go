package terminalinit

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

func ResolveShell() (string, error) {
	if runtime.GOOS == "windows" {
		candidates := []string{os.Getenv("WHARNEX_TERMINAL_SHELL")}
		if tools := strings.TrimSpace(os.Getenv("WHARNEX_TOOLS_DIR")); tools != "" {
			candidates = append(candidates, filepath.Join(tools, "bash.exe"))
		}
		if git, err := exec.LookPath("git.exe"); err == nil {
			candidates = append(candidates, filepath.Join(filepath.Dir(git), "..", "bin", "bash.exe"))
		}
		for _, base := range []string{os.Getenv("ProgramFiles"), os.Getenv("ProgramFiles(x86)"), filepath.Join(os.Getenv("LOCALAPPDATA"), "Programs")} {
			if base != "" {
				candidates = append(candidates, filepath.Join(base, "Git", "bin", "bash.exe"))
			}
		}
		return FindWindowsBash(candidates)
	}
	if configured := strings.TrimSpace(os.Getenv("WHARNEX_TERMINAL_SHELL")); configured != "" {
		if info, err := os.Stat(configured); err == nil && filepath.IsAbs(configured) && info.Mode().IsRegular() && info.Mode()&0111 != 0 {
			return configured, nil
		}
		return "", errors.New("the configured shell is unavailable; select an executable shell in Settings > Native runtime")
	}
	if shell := strings.TrimSpace(os.Getenv("SHELL")); filepath.IsAbs(shell) {
		if info, err := os.Stat(shell); err == nil && !info.IsDir() && info.Mode()&0111 != 0 {
			return shell, nil
		}
	}
	for _, shell := range []string{"/bin/bash", "/bin/sh"} {
		if _, err := os.Stat(shell); err == nil {
			return shell, nil
		}
	}
	return "", errors.New("no interactive shell is available")
}

// FindWindowsBash accepts executable paths, never shell arguments or WSL shims.
func FindWindowsBash(candidates []string) (string, error) {
	for index, candidate := range candidates {
		candidate = strings.TrimSpace(candidate)
		if candidate == "" {
			continue
		}
		if filepath.IsAbs(candidate) && strings.EqualFold(filepath.Base(candidate), "bash.exe") {
			if info, err := os.Stat(candidate); err == nil && info.Mode().IsRegular() {
				return filepath.Clean(candidate), nil
			}
		}
		if index == 0 {
			return "", errors.New("the configured Git Bash executable is unavailable; select bash.exe in Settings > Native runtime")
		}
	}
	return "", errors.New("Git Bash was not found; install Git for Windows or select bash.exe in Settings > Native runtime")
}

func HostEnvironment(base []string) []string {
	env := append([]string(nil), base...)
	if runtime.GOOS == "windows" {
		home, _ := os.UserHomeDir()
		if home != "" {
			env = ReplaceEnvironmentValue(env, "HOME", filepath.ToSlash(home))
		}
		env = ReplaceEnvironmentValue(env, "MSYS_NO_PATHCONV", "1")
	}
	return env
}
