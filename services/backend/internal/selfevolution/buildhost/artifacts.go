package buildhost

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"golang.org/x/sys/unix"
)

var artifactTrees = []struct{ path, backup string }{
	{"dist", "root-dist"},
	{"services/frontend/dist", "frontend-dist"},
	{"services/webapp/dist", "webapp-dist"},
}

// ArtifactAccessError means Apply stopped before the verified candidate was merged.
type ArtifactAccessError struct {
	Path string
	Err  error
}

func (e *ArtifactAccessError) Error() string {
	return fmt.Sprintf("Wharnex cannot replace its generated build artifacts at %s: %v. Restore access for the Wharnex runtime user and retry host Apply", e.Path, e.Err)
}

func (e *ArtifactAccessError) Unwrap() error { return e.Err }

// CheckArtifacts verifies the directory access required by both build and rollback.
func CheckArtifacts(root string) error {
	for _, tree := range artifactTrees {
		if err := checkArtifactTree(root, tree.path); err != nil {
			return err
		}
	}
	return nil
}

func checkArtifactTree(root, relative string) error {
	path := root
	for _, part := range strings.Split(relative, "/") {
		parent := path
		path = filepath.Join(parent, part)
		info, err := os.Lstat(path)
		if errors.Is(err, fs.ErrNotExist) {
			return requireDirectoryAccess(parent, unix.W_OK|unix.X_OK)
		}
		if err != nil {
			return &ArtifactAccessError{Path: path, Err: err}
		}
		if !info.IsDir() {
			return &ArtifactAccessError{Path: path, Err: errors.New("expected a directory, without symbolic links")}
		}
	}
	if err := requireDirectoryAccess(filepath.Dir(path), unix.W_OK|unix.X_OK); err != nil {
		return err
	}
	return filepath.WalkDir(path, func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return &ArtifactAccessError{Path: path, Err: err}
		}
		if entry.IsDir() {
			return requireDirectoryAccess(path, unix.R_OK|unix.W_OK|unix.X_OK)
		}
		return nil
	})
}

func requireDirectoryAccess(path string, mode uint32) error {
	if err := unix.Access(path, mode); err != nil {
		return &ArtifactAccessError{Path: path, Err: err}
	}
	return nil
}

func CaptureArtifacts(root, snapshot string) error {
	for _, tree := range artifactTrees {
		source := filepath.Join(root, tree.path)
		info, err := os.Lstat(source)
		if errors.Is(err, fs.ErrNotExist) {
			continue
		}
		if err != nil {
			return fmt.Errorf("inspect runtime artifacts: %w", err)
		}
		if !info.IsDir() {
			return &ArtifactAccessError{Path: source, Err: errors.New("expected a directory, without symbolic links")}
		}
		if output, err := exec.Command("cp", "-a", source, filepath.Join(snapshot, tree.backup)).CombinedOutput(); err != nil {
			return fmt.Errorf("backup runtime artifacts: %w: %s", err, strings.TrimSpace(string(output)))
		}
	}
	return nil
}
