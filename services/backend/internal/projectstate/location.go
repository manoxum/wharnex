// Package projectstate owns private, per-project state outside the source tree.
package projectstate

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const identityFile = ".wharnex-project"

var errUnownedDirectory = errors.New("project state has no ownership record")

// Location resolves an existing project's state without creating or migrating it.
func Location(project string) (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	home, err = filepath.EvalSymlinks(home)
	if err != nil {
		return "", err
	}
	target, err := location(home, project)
	if err != nil {
		return "", err
	}
	if legacy, err := deferredLegacy(project, target); err != nil || legacy != "" {
		return legacy, err
	}
	return target, nil
}

func location(home, project string) (string, error) {
	root, err := filepath.Abs(project)
	if err != nil {
		return "", err
	}
	root, err = filepath.EvalSymlinks(root)
	if err != nil {
		return "", fmt.Errorf("resolve project state owner: %w", err)
	}
	info, err := os.Stat(root)
	if err != nil || !info.IsDir() {
		return "", fmt.Errorf("project state owner must be a directory")
	}
	name := filepath.Base(root)
	if name == "." || name == string(filepath.Separator) || strings.ContainsAny(name, "\r\n") {
		return "", fmt.Errorf("invalid project state name")
	}
	base := filepath.Join(home, ".wharnex")
	if info, err := os.Lstat(base); err == nil && !info.IsDir() {
		return "", fmt.Errorf("Wharnex state must be a real directory")
	} else if err != nil && !os.IsNotExist(err) {
		return "", err
	}
	target := filepath.Join(base, name)
	owner, err := readIdentity(target)
	if err != nil && !errors.Is(err, errUnownedDirectory) {
		return "", err
	}
	if errors.Is(err, errUnownedDirectory) || owner != "" && owner != root {
		sum := sha256.Sum256([]byte(root))
		target = filepath.Join(base, fmt.Sprintf("%s-%x", name, sum[:8]))
		owner, err = readIdentity(target)
		if err != nil {
			return "", err
		}
		if owner != "" && owner != root {
			return "", fmt.Errorf("project state identity collision at %s", target)
		}
	}
	if owner != root {
		moved, err := relocatedState(base, root)
		if err != nil {
			return "", err
		}
		if moved != "" {
			target = moved
		}
	}
	if rel, err := filepath.Rel(root, target); err != nil || rel == "." || rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) && !filepath.IsAbs(rel) {
		return "", fmt.Errorf("project state must be outside the project")
	}
	return target, nil
}

func readIdentity(dir string) (string, error) {
	info, err := os.Lstat(dir)
	if os.IsNotExist(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if !info.IsDir() {
		return "", fmt.Errorf("project state must be a real directory: %s", dir)
	}
	file := filepath.Join(dir, identityFile)
	info, err = os.Lstat(file)
	if os.IsNotExist(err) {
		return "", fmt.Errorf("%w: %s", errUnownedDirectory, dir)
	}
	if err != nil {
		return "", err
	}
	if !info.Mode().IsRegular() || info.Size() > 32768 {
		return "", fmt.Errorf("invalid project state ownership record")
	}
	data, err := os.ReadFile(file)
	if err != nil {
		return "", err
	}
	if len(data) == 0 {
		return "", fmt.Errorf("empty project state ownership record")
	}
	return string(data), nil
}
