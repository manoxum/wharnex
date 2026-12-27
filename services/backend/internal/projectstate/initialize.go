package projectstate

import (
	"fmt"
	"os"
	"path/filepath"
	"time"
)

// Ensure locates or initializes private state and migrates a legacy .harness tree.
// Conflicting state and failed renames leave the legacy tree untouched.
func Ensure(project string) (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	home, err = filepath.EvalSymlinks(home)
	if err != nil {
		return "", err
	}
	base := filepath.Join(home, ".wharnex")
	if err := realDirectory(base); err != nil {
		return "", err
	}
	if err := os.Chmod(base, 0o700); err != nil {
		return "", err
	}
	lock := filepath.Join(base, ".project-state-migration.lock")
	for attempt := 0; ; attempt++ {
		err = os.Mkdir(lock, 0o700)
		if err == nil {
			break
		}
		if !os.IsExist(err) {
			return "", err
		}
		if attempt >= 100 {
			return "", fmt.Errorf("project state migration is locked at %s; retry after the other initializer finishes", lock)
		}
		time.Sleep(10 * time.Millisecond)
	}
	defer os.Remove(lock)
	target, err := location(home, project)
	if err != nil {
		return "", err
	}
	if legacy, err := deferredLegacy(project, target); err != nil || legacy != "" {
		return legacy, err
	}
	root, err := filepath.Abs(project)
	if err != nil {
		return "", err
	}
	root, err = filepath.EvalSymlinks(root)
	if err != nil {
		return "", err
	}
	legacy := filepath.Join(root, ".harness") // Read/migrate-only compatibility boundary.
	info, legacyErr := os.Lstat(legacy)
	if legacyErr != nil && !os.IsNotExist(legacyErr) {
		return "", legacyErr
	}
	if legacyErr == nil && !info.IsDir() {
		return "", fmt.Errorf("legacy project state must be a real directory: %s", legacy)
	}
	_, targetErr := os.Lstat(target)
	if targetErr != nil && !os.IsNotExist(targetErr) {
		return "", targetErr
	}
	if legacyErr == nil && targetErr == nil {
		if err := legacyConflict(legacy, target); err != nil {
			return "", err
		}
	} else if legacyErr == nil {
		if _, err := os.Lstat(filepath.Join(legacy, identityFile)); !os.IsNotExist(err) {
			return "", fmt.Errorf("legacy state contains a reserved ownership record")
		}
		if err := migrationReady(legacy); err != nil {
			return "", err
		}
		// Atomic rename avoids partial copies or deleting source data on failure.
		if err := os.Rename(legacy, target); err != nil {
			return "", fmt.Errorf("move project state from %s to %s (source preserved): %w", legacy, target, err)
		}
	} else if err := realDirectory(target); err != nil {
		return "", err
	}
	if err := recordOwnership(target, root); err != nil {
		return "", err
	}
	if err := os.Chmod(target, 0o700); err != nil {
		return "", err
	}
	return target, nil
}

func realDirectory(dir string) error {
	if err := os.Mkdir(dir, 0o700); err != nil && !os.IsExist(err) {
		return err
	}
	info, err := os.Lstat(dir)
	if err != nil {
		return err
	}
	if !info.IsDir() {
		return fmt.Errorf("project state component must be a real directory: %s", dir)
	}
	return nil
}
