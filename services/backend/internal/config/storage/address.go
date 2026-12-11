// Package storage selects an explicit database or a fresh-install SQLite default.
package storage

import (
	"net/url"
	"os"
	"path/filepath"
	"strings"
)

func Address(stateFile, explicit string) string {
	if value := strings.TrimSpace(explicit); value != "" {
		return value
	}
	directory := filepath.Dir(stateFile)
	if _, err := os.Stat(filepath.Join(directory, "wharnex.sqlite.initialized")); err == nil {
		path, _ := filepath.Abs(filepath.Join(directory, "wharnex.sqlite"))
		return "sqlite:" + (&url.URL{Path: filepath.ToSlash(path)}).EscapedPath()
	}
	// A missing PostgreSQL URL on an old installation is a configuration failure,
	// never authorization to show an empty replacement database.
	for _, name := range []string{"postgres.env", "stack-postgres-migrated-v1", "stack-postgres-reconciled-v2"} {
		if _, err := os.Stat(filepath.Join(directory, name)); err == nil {
			return ""
		}
	}
	path, err := filepath.Abs(filepath.Join(directory, "wharnex.sqlite"))
	if err != nil {
		return ""
	}
	return "sqlite:" + (&url.URL{Path: filepath.ToSlash(path)}).EscapedPath()
}
