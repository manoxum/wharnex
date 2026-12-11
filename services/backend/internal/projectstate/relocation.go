package projectstate

import (
	"fmt"
	"os"
	"path/filepath"
)

const filesystemIdentityFile = ".wharnex-project-inode"

// A rename preserves the directory's filesystem identity. Only a vanished
// former root may transfer ownership; a copy can never claim the original state.
func relocatedState(base, root string) (string, error) {
	key := filesystemIdentity(root)
	if key == "" {
		return "", nil
	}
	entries, err := os.ReadDir(base)
	if os.IsNotExist(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if len(entries) > 2000 {
		return "", fmt.Errorf("too many Wharnex state entries to resolve project relocation")
	}
	found := ""
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		dir := filepath.Join(base, entry.Name())
		if readFilesystemIdentity(dir) != key {
			continue
		}
		owner, err := readIdentity(dir)
		if err != nil {
			return "", err
		}
		if owner != root {
			if _, err := os.Stat(owner); !os.IsNotExist(err) {
				continue
			}
		}
		if found != "" {
			return "", fmt.Errorf("ambiguous relocated project state")
		}
		found = dir
	}
	return found, nil
}

func readFilesystemIdentity(dir string) string {
	file := filepath.Join(dir, filesystemIdentityFile)
	info, err := os.Lstat(file)
	if err != nil || !info.Mode().IsRegular() || info.Size() > 256 {
		return ""
	}
	data, err := os.ReadFile(file)
	if err != nil {
		return ""
	}
	return string(data)
}

func recordOwnership(dir, root string) error {
	owner, err := readIdentity(dir)
	if err == nil && owner == root && readFilesystemIdentity(dir) == filesystemIdentity(root) {
		return nil
	}
	if err == nil && owner != root {
		if readFilesystemIdentity(dir) != filesystemIdentity(root) {
			return fmt.Errorf("project state ownership mismatch")
		}
		if _, err := os.Stat(owner); !os.IsNotExist(err) {
			return fmt.Errorf("former project state owner still exists")
		}
	} else if err != nil {
		if _, statErr := os.Lstat(filepath.Join(dir, identityFile)); !os.IsNotExist(statErr) {
			return err
		}
	}
	for name, value := range map[string]string{identityFile: root, filesystemIdentityFile: filesystemIdentity(root)} {
		tmp, err := os.CreateTemp(dir, ".ownership-*")
		if err != nil {
			return err
		}
		_, writeErr := tmp.WriteString(value)
		closeErr := tmp.Close()
		if writeErr != nil {
			os.Remove(tmp.Name())
			return writeErr
		}
		if closeErr != nil {
			os.Remove(tmp.Name())
			return closeErr
		}
		if err := os.Rename(tmp.Name(), filepath.Join(dir, name)); err != nil {
			os.Remove(tmp.Name())
			return err
		}
	}
	return nil
}
