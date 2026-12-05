// Package workspaceediting owns explicit human file-management mutations.
package workspaceediting

import (
	"errors"
	"kernl.local/harness/backend/internal/workspacefs"
)

type Targets struct {
	Project, Mirror string
	Publish         func(string, map[string]any)
}

func Create(target Targets, path, kind string) (*workspacefs.File, error) {
	switch kind {
	case "file":
		file, err := workspacefs.CreateFile(target.Project, path)
		if err != nil {
			return nil, err
		}
		if target.Mirror != "" {
			_, _ = workspacefs.CreateFile(target.Mirror, path)
		}
		target.Publish("editor.file_created", map[string]any{"path": path})
		return &file, nil
	case "directory":
		if err := workspacefs.CreateDirectory(target.Project, path); err != nil {
			return nil, err
		}
		if target.Mirror != "" {
			_ = workspacefs.CreateDirectory(target.Mirror, path)
		}
		target.Publish("editor.directory_created", map[string]any{"path": path})
		return nil, nil
	default:
		return nil, errors.New("workspace path kind must be file or directory")
	}
}
func Rename(target Targets, from, to string) error {
	if err := workspacefs.Rename(target.Project, from, to); err != nil {
		return err
	}
	if target.Mirror != "" {
		_ = workspacefs.Rename(target.Mirror, from, to)
	}
	target.Publish("editor.path_renamed", map[string]any{"from": from, "to": to})
	return nil
}
func Delete(target Targets, path string) error {
	if err := workspacefs.Delete(target.Project, path); err != nil {
		return err
	}
	if target.Mirror != "" {
		_ = workspacefs.Delete(target.Mirror, path)
	}
	target.Publish("editor.path_deleted", map[string]any{"path": path})
	return nil
}
func Copy(target Targets, from, to string) error {
	if err := workspacefs.Copy(target.Project, from, to); err != nil {
		return err
	}
	if target.Mirror != "" {
		_ = workspacefs.Copy(target.Mirror, from, to)
	}
	target.Publish("editor.path_copied", map[string]any{"from": from, "path": to})
	return nil
}
