package workspacefs

import (
	"errors"
	contextbundle "kernl.local/harness/backend/internal/contextbundle"
	"os"
	"path/filepath"
	"strings"
)

func safeExistingFile(root, rel string) (string, error) {
	path, err := safeTargetFile(root, rel)
	if err != nil {
		return "", err
	}
	info, err := os.Lstat(path)
	if err != nil {
		return "", err
	}
	if info.Mode()&os.ModeSymlink != 0 {
		return "", errors.New("symlink files are not editable")
	}
	if !info.Mode().IsRegular() {
		return "", errors.New("path is not a regular file")
	}
	resolved, err := filepath.EvalSymlinks(path)
	if err != nil {
		return "", err
	}
	if err := ensureInside(root, resolved); err != nil {
		return "", err
	}
	return path, nil
}

func safeTargetFile(root, rel string) (string, error) {
	if strings.TrimSpace(rel) == "" {
		return "", errors.New("file path is required")
	}
	if filepath.IsAbs(rel) {
		return "", errors.New("absolute file path denied")
	}
	clean := filepath.Clean(filepath.FromSlash(rel))
	if clean == "." || clean == ".." || strings.HasPrefix(clean, ".."+string(filepath.Separator)) {
		return "", errors.New("file path escapes project root")
	}
	relSlash := filepath.ToSlash(clean)
	policy := newEditorPolicy(root)
	policy.generated = []string{"dist", "build", "coverage", ".next", ".vite"}
	if policy.excluded(relSlash, false, true) {
		return "", errors.New("file is excluded by Wharnex security/context policy")
	}
	absoluteRoot, err := filepath.Abs(root)
	if err != nil {
		return "", err
	}
	target := filepath.Join(absoluteRoot, clean)
	if err := ensureInside(absoluteRoot, target); err != nil {
		return "", err
	}
	if info, statErr := os.Lstat(target); statErr == nil {
		if info.Mode()&os.ModeSymlink != 0 {
			return "", errors.New("symlink files are not editable")
		}
		if !info.Mode().IsRegular() {
			return "", errors.New("target path is not a regular file")
		}
	} else if os.IsNotExist(statErr) {
		if contextbundle.IsEditorEnvironmentFile(relSlash) {
			return "", errors.New("environment files must already exist before they can be edited")
		}
	} else {
		return "", statErr
	}
	parent := filepath.Dir(target)
	parentRel, err := filepath.Rel(absoluteRoot, parent)
	if err != nil {
		return "", err
	}
	current := absoluteRoot
	for _, part := range strings.Split(parentRel, string(filepath.Separator)) {
		if part == "" || part == "." {
			continue
		}
		current = filepath.Join(current, part)
		info, statErr := os.Lstat(current)
		if os.IsNotExist(statErr) {
			continue
		}
		if statErr != nil {
			return "", statErr
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return "", errors.New("symlink parent directories are not editable")
		}
		if !info.IsDir() {
			return "", errors.New("file parent path contains a non-directory component")
		}
	}
	return target, nil
}
