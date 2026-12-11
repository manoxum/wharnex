package activation

import (
	"path/filepath"
	"strings"
)

func PatchPaths(patch string) []string {
	paths := map[string]struct{}{}
	add := func(value string) {
		value = strings.TrimSpace(value)
		if fields := strings.Fields(value); len(fields) > 0 {
			value = fields[0]
		}
		if value == "" || value == "/dev/null" {
			return
		}
		value = strings.TrimPrefix(value, "a/")
		value = strings.TrimPrefix(value, "b/")
		value = filepath.Clean(value)
		if value != "." && value != ".." && !filepath.IsAbs(value) && !strings.HasPrefix(value, ".."+string(filepath.Separator)) {
			paths[value] = struct{}{}
		}
	}
	for _, line := range strings.Split(patch, "\n") {
		switch {
		case strings.HasPrefix(line, "diff --git "):
			fields := strings.Fields(strings.TrimPrefix(line, "diff --git "))
			if len(fields) == 2 {
				add(fields[0])
				add(fields[1])
			}
		case strings.HasPrefix(line, "--- "), strings.HasPrefix(line, "+++ "):
			add(line[4:])
		case strings.HasPrefix(line, "rename from "):
			add(strings.TrimPrefix(line, "rename from "))
		case strings.HasPrefix(line, "rename to "):
			add(strings.TrimPrefix(line, "rename to "))
		case strings.HasPrefix(line, "copy from "):
			add(strings.TrimPrefix(line, "copy from "))
		case strings.HasPrefix(line, "copy to "):
			add(strings.TrimPrefix(line, "copy to "))
		}
	}
	return uniqueSorted(paths)
}
