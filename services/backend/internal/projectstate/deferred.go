package projectstate

import (
	"fmt"
	"os"
	"path/filepath"
)

const deferMigrationEnv = "WHARNEX_DEFER_PROJECT_STATE_MIGRATION"

// The lifecycle pins this generation while old processes retain absolute paths.
// It never creates a legacy tree, follows a legacy symlink or merges two states.
func deferredLegacy(project, target string) (string, error) {
	if os.Getenv(deferMigrationEnv) != "1" {
		return "", nil
	}
	root, err := filepath.Abs(project)
	if err != nil {
		return "", err
	}
	root, err = filepath.EvalSymlinks(root)
	if err != nil {
		return "", err
	}
	legacy := filepath.Join(root, ".harness")
	info, err := os.Lstat(legacy)
	if os.IsNotExist(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if !info.IsDir() {
		return "", fmt.Errorf("legacy project state must be a real directory: %s", legacy)
	}
	if _, err := os.Lstat(target); err == nil {
		return "", fmt.Errorf("both legacy and external project state exist; reconcile %s with %s before reopening", legacy, target)
	} else if !os.IsNotExist(err) {
		return "", err
	}
	return legacy, nil
}
