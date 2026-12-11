package workspacefs

import (
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

const maxCopyBytes int64 = 128 << 20
const maxCopyEntries = 10000

type copyEntry struct {
	source, target string
	directory      bool
	mode           fs.FileMode
}

// Copy preflights every child before creating anything. It never overwrites a
// destination, follows symlinks or transfers excluded metadata/secret paths.
func Copy(root, from, to string) error {
	policy := newEditorPolicy(root)
	source, info, err := safeExistingPathWithPolicy(root, from, policy)
	if err != nil {
		return err
	}
	if err = validateParentChain(root, filepath.Dir(source)); err != nil {
		return err
	}
	target, err := safeNewPathWithPolicy(root, to, info.IsDir(), policy)
	if err != nil {
		return err
	}
	if info.IsDir() && (target == source || strings.HasPrefix(target, source+string(filepath.Separator))) {
		return errors.New("a folder cannot be copied inside itself")
	}
	entries := []copyEntry{}
	var total int64
	err = filepath.WalkDir(source, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		rel, err := filepath.Rel(root, path)
		if err != nil {
			return err
		}
		_, stat, err := safeExistingPathWithPolicy(root, filepath.ToSlash(rel), policy)
		if err != nil {
			return fmt.Errorf("cannot copy %s: %w", rel, err)
		}
		if len(entries) >= maxCopyEntries {
			return errors.New("copy exceeds the 10000 item limit")
		}
		total += stat.Size()
		if total > maxCopyBytes {
			return errors.New("copy exceeds the 128 MiB limit")
		}
		suffix, err := filepath.Rel(source, path)
		if err != nil {
			return err
		}
		destination := target
		if suffix != "." {
			destination = filepath.Join(target, suffix)
		}
		entries = append(entries, copyEntry{source: path, target: destination, directory: stat.IsDir(), mode: stat.Mode().Perm()})
		return nil
	})
	if err != nil {
		return err
	}
	created := false
	remaining := maxCopyBytes
	for _, entry := range entries {
		if entry.directory {
			err = os.Mkdir(entry.target, 0o700)
		} else {
			err = copyFile(entry, &remaining)
		}
		if err != nil {
			if created {
				_ = os.RemoveAll(target)
			}
			return fmt.Errorf("copy workspace path: %w", err)
		}
		created = true
	}
	// Restore directories only after populating them: a source directory may
	// be read-only, and creation permissions are filtered by the process umask.
	for i := len(entries) - 1; i >= 0; i-- {
		entry := entries[i]
		if entry.directory {
			if err := os.Chmod(entry.target, entry.mode); err != nil {
				return fmt.Errorf("restore copied directory permissions: %w", err)
			}
		}
	}
	return nil
}
func copyFile(entry copyEntry, remaining *int64) error {
	source, err := os.Open(entry.source)
	if err != nil {
		return err
	}
	defer source.Close()
	destination, err := os.OpenFile(entry.target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return err
	}
	copied, copyErr := io.Copy(destination, io.LimitReader(source, *remaining+1))
	if copyErr == nil && copied > *remaining {
		copyErr = errors.New("copy exceeds the 128 MiB limit")
	}
	if copyErr == nil {
		copyErr = destination.Chmod(entry.mode)
	}
	closeErr := destination.Close()
	if copyErr == nil {
		copyErr = closeErr
	}
	if copyErr != nil {
		_ = os.Remove(entry.target)
		return copyErr
	}
	*remaining -= copied
	return nil
}
