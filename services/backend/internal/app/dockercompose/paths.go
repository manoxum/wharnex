package dockercompose

import (
	"path/filepath"
	"strings"
)

// LabelPaths reads a comma-separated Compose label of files, resolving relative entries against the working directory.
func LabelPaths(raw, workingDir string) []string {
	parts := strings.Split(raw, ",")
	paths := make([]string, 0, len(parts))
	for _, part := range parts {
		value := strings.TrimSpace(part)
		if value == "" {
			continue
		}
		if !filepath.IsAbs(value) && strings.TrimSpace(workingDir) != "" {
			value = filepath.Join(workingDir, value)
		}
		paths = append(paths, filepath.Clean(value))
	}
	return paths
}
