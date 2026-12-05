// Package folders provides a directory-only catalogue rooted in the user's home.
package folders

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
)

type Entry struct {
	Name string `json:"name"`
	Path string `json:"path"`
}
type Listing struct {
	Path      string  `json:"path"`
	Parent    string  `json:"parent"`
	Home      string  `json:"home"`
	Entries   []Entry `json:"entries"`
	Truncated bool    `json:"truncated"`
}

func Browse(home, requested string) (Listing, error) {
	result := Listing{Entries: []Entry{}}
	root, err := filepath.EvalSymlinks(home)
	if err != nil {
		return result, errors.New("home folder is unavailable")
	}
	if requested == "" {
		requested = root
	}
	current, err := filepath.EvalSymlinks(requested)
	if err != nil || !filepath.IsAbs(current) {
		return result, errors.New("folder is unavailable")
	}
	rel, err := filepath.Rel(root, current)
	if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return result, errors.New("choose a folder inside your home directory")
	}
	for _, segment := range strings.Split(rel, string(filepath.Separator)) {
		if segment != "." && strings.HasPrefix(segment, ".") {
			return result, errors.New("hidden system folders are not available in this picker")
		}
	}
	entries, err := os.ReadDir(current)
	if err != nil {
		return result, errors.New("this folder cannot be opened")
	}
	result.Path, result.Home = current, root
	if current != root {
		result.Parent = filepath.Dir(current)
	}
	for _, entry := range entries {
		if strings.HasPrefix(entry.Name(), ".") || !entry.IsDir() {
			continue
		}
		if len(result.Entries) >= 1000 {
			result.Truncated = true
			break
		}
		result.Entries = append(result.Entries, Entry{Name: entry.Name(), Path: filepath.Join(current, entry.Name())})
	}
	return result, nil
}
