package executionbase

import (
	"archive/zip"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"kernl.local/harness/backend/internal/changeset"
	"kernl.local/harness/backend/internal/sandbox/workspacecopy"
)

// CanReconcile requires immutable evidence for every read/write/barrier path.
// A created path is deliberately absent from the request's historical archive.
func CanReconcile(archive string, required, created []string) bool {
	if archive == "" {
		return false
	}
	info, err := os.Stat(archive)
	if err != nil || !info.Mode().IsRegular() {
		return false
	}
	reader, err := zip.OpenReader(archive)
	if err != nil {
		return false
	}
	defer reader.Close()
	entries := make(map[string]bool, len(reader.File))
	for _, entry := range reader.File {
		if !entry.FileInfo().IsDir() {
			entries[filepath.ToSlash(strings.TrimPrefix(entry.Name, "./"))] = true
		}
	}
	for _, path := range created {
		entries[path] = true
	}
	for _, path := range required {
		if !entries[path] {
			return false
		}
	}
	return true
}

// Prepare retains the request's immutable files and hydrates only missing host
// dependencies. The plan's created paths cannot be resurrected from the host.
func Prepare(projectPath, archive string, created []string, stale bool) (string, func(), error) {
	if !stale {
		return projectPath, func() {}, nil
	}
	if archive == "" {
		return "", func() {}, errors.New("immutable request base is unavailable")
	}
	root, cleanup, err := changeset.ExtractArchive(archive)
	if err != nil {
		return "", func() {}, err
	}
	if err := workspacecopy.HydrateMissingProjectFilesExcept(root, projectPath, created); err != nil {
		cleanup()
		return "", func() {}, fmt.Errorf("hydrate immutable request base: %w", err)
	}
	return root, cleanup, nil
}
