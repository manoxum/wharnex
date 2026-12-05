package projectgit

import (
	"context"
	"errors"
	"fmt"
	"kernl.local/harness/backend/internal/projectlaunch/hostaccess"
	"kernl.local/harness/backend/internal/projectlaunch/identity"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

var ErrGitUnavailable = errors.New("git executable not found")

// Clone creates a new project checkout and recursively initializes every Git
// submodule. The destination must not already exist, which prevents accidental
// replacement of an existing workspace.
func Clone(ctx context.Context, source, parent, directory string, account ...identity.Account) (string, error) {
	if len(account) > 0 && hostaccess.Available() {
		root, err := hostaccess.Clone(ctx, source, parent, directory, account[0])
		if err != nil {
			return "", err
		}
		if _, err := Ensure(ctx, root); err != nil {
			return "", err
		}
		return root, nil
	}
	return cloneLocal(ctx, source, parent, directory, account...)
}

// CloneWithLocalIdentity is called by the host Git socket after human selection.
func CloneWithLocalIdentity(ctx context.Context, source, parent, directory string, account identity.Account) (string, error) {
	return cloneLocal(ctx, source, parent, directory, account)
}
func cloneLocal(ctx context.Context, source, parent, directory string, account ...identity.Account) (string, error) {
	source = strings.TrimSpace(source)
	if err := validateCloneSource(source); err != nil {
		return "", err
	}
	parentAbs, err := filepath.Abs(strings.TrimSpace(parent))
	if err != nil {
		return "", fmt.Errorf("resolve clone parent: %w", err)
	}
	info, err := os.Stat(parentAbs)
	if err != nil || !info.IsDir() {
		return "", errors.New("clone parent must be an existing directory")
	}
	if directory == "" {
		directory = cloneDirectoryName(source)
	}
	if err := validateDirectoryName(directory); err != nil {
		return "", err
	}
	destination := filepath.Join(parentAbs, directory)
	if _, err := os.Lstat(destination); err == nil {
		return "", fmt.Errorf("clone destination already exists: %s", destination)
	} else if !os.IsNotExist(err) {
		return "", fmt.Errorf("inspect clone destination: %w", err)
	}
	if _, err := exec.LookPath("git"); err != nil {
		return "", ErrGitUnavailable
	}
	args := []string{"clone", "--recurse-submodules", "--", source, destination}
	env := os.Environ()
	if len(account) > 0 {
		if err := identity.ValidateClone(source, account[0]); err != nil {
			return "", err
		}
		var authErr error
		env, authErr = identity.Environment(ctx, account[0])
		if authErr != nil {
			return "", authErr
		}
		args = append([]string{"-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential"}, args...)
	}
	cmd := exec.CommandContext(ctx, "git", args...)
	cmd.Env = append(env, "GIT_TERMINAL_PROMPT=0")
	if output, err := cmd.CombinedOutput(); err != nil {
		if len(account) > 0 {
			return "", errors.New("could not clone this repository; check account access and destination")
		}
		message := strings.ReplaceAll(strings.TrimSpace(string(output)), source, "<repository>")
		return "", fmt.Errorf("git clone --recurse-submodules: %s", message)
	}
	if _, err := Ensure(ctx, destination); err != nil {
		return "", fmt.Errorf("prepare cloned project: %w", err)
	}
	return destination, nil
}

func validateCloneSource(source string) error {
	if source == "" || strings.HasPrefix(source, "-") {
		return errors.New("git repository URL/path is required")
	}
	if filepath.IsAbs(source) {
		return nil
	}
	for _, prefix := range []string{"https://", "http://", "ssh://", "git://", "file://"} {
		if strings.HasPrefix(source, prefix) {
			return nil
		}
	}
	at, colon := strings.Index(source, "@"), strings.Index(source, ":")
	if at > 0 && colon > at+1 && colon < len(source)-1 {
		return nil
	}
	return errors.New("git repository must be an absolute local path or a supported Git URL")
}

func cloneDirectoryName(source string) string {
	value := strings.TrimSuffix(strings.TrimSpace(source), "/")
	if idx := strings.LastIndex(value, ":"); idx >= 0 && !strings.Contains(value[idx+1:], "/") {
		value = value[idx+1:]
	}
	value = filepath.Base(value)
	value = strings.TrimSuffix(value, ".git")
	if value == "." || value == string(filepath.Separator) || value == "" {
		return "project"
	}
	return value
}

func validateDirectoryName(value string) error {
	value = strings.TrimSpace(value)
	if value == "" || value == "." || value == ".." || filepath.Base(value) != value || strings.ContainsAny(value, `/\\`) {
		return errors.New("project directory name must be a single path segment")
	}
	if strings.HasPrefix(value, "-") {
		return errors.New("project directory name must not start with '-'")
	}
	return nil
}

// Create makes an empty project directory and initializes its Git boundary.
func Create(ctx context.Context, parent, directory string) (string, error) {
	parentAbs, err := filepath.Abs(strings.TrimSpace(parent))
	if err != nil {
		return "", fmt.Errorf("resolve project parent: %w", err)
	}
	info, err := os.Stat(parentAbs)
	if err != nil || !info.IsDir() {
		return "", errors.New("project parent must be an existing directory")
	}
	if err := validateDirectoryName(directory); err != nil {
		return "", err
	}
	root := filepath.Join(parentAbs, strings.TrimSpace(directory))
	if err := os.Mkdir(root, 0o755); err != nil {
		if os.IsExist(err) {
			return "", fmt.Errorf("project directory already exists: %s", root)
		}
		return "", fmt.Errorf("create project directory: %w", err)
	}
	if _, err := Ensure(ctx, root); err != nil {
		_ = os.RemoveAll(root)
		return "", err
	}
	return root, nil
}
