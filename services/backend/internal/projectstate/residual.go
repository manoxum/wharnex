package projectstate

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// legacyConflict decides whether a project-local .harness competes with the
// existing external state. location only returns an existing target this project
// owns, so a tree without durable Wharnex data has nothing to reconcile: other
// tools use that name for their own logs and locks. It is left untouched.
func legacyConflict(legacy, target string) error {
	residual, err := residualLegacy(legacy)
	if err != nil {
		return err
	}
	if residual {
		return nil
	}
	return fmt.Errorf("both legacy and external project state exist; reconcile %s with %s before reopening", legacy, target)
}

// residualLegacy accepts only real logs/run directories without pid records.
// Anything else may be Wharnex data or a live runtime and stays a conflict.
func residualLegacy(legacy string) (bool, error) {
	entries, err := os.ReadDir(legacy)
	if err != nil {
		return false, err
	}
	for _, entry := range entries {
		if !entry.IsDir() || entry.Name() != "logs" && entry.Name() != "run" {
			return false, nil
		}
	}
	records, err := os.ReadDir(filepath.Join(legacy, "run"))
	if err != nil && !os.IsNotExist(err) {
		return false, err
	}
	for _, record := range records {
		if strings.HasSuffix(record.Name(), ".pid") {
			return false, nil
		}
	}
	return true, nil
}
