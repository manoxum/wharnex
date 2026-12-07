package workspacefs

import (
	"io/fs"
	"os"
	"path/filepath"
	"sort"
)

type Listing struct {
	Files     []Entry `json:"files"`
	Truncated bool    `json:"truncated,omitempty"`
}

func List(root string) ([]Entry, error) {
	listing, err := ListVisible(root, nil)
	return listing.Files, err
}

// ListVisible reveals only allowlisted generated directories, bounded separately
// from the ordinary project tree. It never modifies the context export policy.
func ListVisible(root string, visible []string) (Listing, error) {
	root, err := filepath.Abs(root)
	if err != nil {
		return Listing{}, err
	}
	policy := newEditorPolicy(root)
	revealedPolicy := newEditorPolicy(root)
	revealedPolicy.generated = visible
	revealed := 0
	truncated := false
	entries := make([]Entry, 0, 256)
	err = filepath.WalkDir(root, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if path == root {
			return nil
		}
		rel, err := filepath.Rel(root, path)
		if err != nil {
			return err
		}
		rel = filepath.ToSlash(rel)
		hidden := policy.excluded(rel, entry.IsDir(), true)
		allowed := !hidden || !revealedPolicy.excluded(rel, entry.IsDir(), true)
		if !allowed || hidden && revealed >= 5000 {
			if allowed {
				truncated = true
			}
			if entry.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		if entry.Type()&os.ModeSymlink != 0 {
			if entry.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		if hidden {
			revealed++
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		kind := "file"
		if entry.IsDir() {
			kind = "directory"
		}
		entries = append(entries, Entry{Path: rel, Name: entry.Name(), Kind: kind, Size: info.Size()})
		return nil
	})
	if err != nil {
		return Listing{}, err
	}
	sort.Slice(entries, func(i, j int) bool {
		if entries[i].Kind != entries[j].Kind {
			return entries[i].Kind == "directory"
		}
		return entries[i].Path < entries[j].Path
	})
	return Listing{Files: entries, Truncated: truncated}, nil
}
