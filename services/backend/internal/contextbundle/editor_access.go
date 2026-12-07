package contextbundle

import (
	"path"
	"strings"
)

// ShouldIgnoreEditorPath keeps the normal context boundary for the human Editor,
// except for existing environment files. Environment files remain excluded from
// model context and sandbox copies; this helper only decides whether the trusted
// local Editor may expose a path that already exists on disk.
func ShouldIgnoreEditorPath(rel string, isDir bool, patterns []string) bool {
	clean := strings.TrimPrefix(filepathSlash(rel), "./")
	if !isDir && IsEditorEnvironmentFile(clean) {
		for parent := path.Dir(clean); parent != "." && parent != "/"; parent = path.Dir(parent) {
			if ShouldIgnoreWithPatterns(parent, true, patterns) {
				return true
			}
		}
		return false
	}
	return ShouldIgnoreWithPatterns(clean, isDir, patterns)
}

// IsEditorEnvironmentFile identifies the environment-file naming forms that the
// Editor may expose as a human-only local surface.
func IsEditorEnvironmentFile(rel string) bool {
	name := strings.ToLower(path.Base(filepathSlash(rel)))
	return name == ".env" || strings.HasPrefix(name, ".env.") || strings.HasSuffix(name, ".env")
}

// ShouldIgnoreEditorRepositoryPath is a human-only exception for initialized,
// measured repository code under vendor. Context bundles keep their mandatory
// vendor exclusion. Explicit ignore patterns and other security exclusions win.
func ShouldIgnoreEditorRepositoryPath(rel string, isDir bool, patterns []string, repository string, environment bool) bool {
	clean := strings.TrimPrefix(filepathSlash(rel), "./")
	for current := clean; current != "." && current != "/"; current = path.Dir(current) {
		if matchesIgnorePatterns(current, patterns) {
			return true
		}
	}
	parts := strings.Split(clean, "/")
	root := strings.Split(repository, "/")
	for i := 0; i < len(parts) && i < len(root); i++ {
		if strings.EqualFold(parts[i], "vendor") && strings.EqualFold(root[i], "vendor") {
			parts[i] = "wharnex-editor-repository"
		}
	}
	safe := strings.Join(parts, "/")
	for parent := path.Dir(safe); parent != "." && parent != "/"; parent = path.Dir(parent) {
		if ShouldIgnoreWithPatterns(parent, true, nil) {
			return true
		}
	}
	if environment {
		return ShouldIgnoreEditorPath(safe, isDir, nil)
	}
	return ShouldIgnoreWithPatterns(safe, isDir, nil)
}

// ShouldIgnoreEditorGeneratedPath admits only generated directories in a human
// projection. Explicit ignores and all other context exclusions still win.
func ShouldIgnoreEditorGeneratedPath(rel string, isDir bool, patterns, visible []string) bool {
	clean := strings.TrimPrefix(filepathSlash(rel), "./")
	for current := clean; current != "." && current != "/"; current = path.Dir(current) {
		if matchesIgnorePatterns(current, patterns) {
			return true
		}
	}
	parts := strings.Split(clean, "/")
	for i, part := range parts {
		if i == len(parts)-1 && !isDir {
			break
		}
		for _, name := range visible {
			switch name {
			case "dist", "build", "coverage", ".next", ".vite":
				if strings.EqualFold(part, name) {
					parts[i] = "wharnex-generated-output"
				}
			}
		}
	}
	safe := strings.Join(parts, "/")
	for parent := path.Dir(safe); parent != "." && parent != "/"; parent = path.Dir(parent) {
		if ShouldIgnoreWithPatterns(parent, true, nil) {
			return true
		}
	}
	return ShouldIgnoreEditorPath(safe, isDir, nil)
}
