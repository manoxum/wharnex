package projectcatalog

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// FolderRemoved reports whether a project folder is known to be gone. The
// containerized backend sees only the operator's home, so absence proves
// nothing elsewhere. The nearest folder that still exists must hold something:
// an empty one may be the mount point of a disk that is not mounted. A folder
// that comes back is listed again.
func FolderRemoved(home, projectPath string) bool {
	if home == "" || !within(home, projectPath) {
		return false
	}
	if _, err := os.Stat(projectPath); !errors.Is(err, fs.ErrNotExist) {
		return false
	}
	for folder := filepath.Dir(projectPath); within(home, folder); folder = filepath.Dir(folder) {
		entries, err := os.ReadDir(folder)
		if errors.Is(err, fs.ErrNotExist) {
			continue
		}
		return err == nil && len(entries) > 0
	}
	_, err := os.Stat(home)
	return err == nil
}

func within(root, path string) bool {
	relative, err := filepath.Rel(root, path)
	return err == nil && relative != "." && relative != ".." && !strings.HasPrefix(relative, ".."+string(filepath.Separator))
}
