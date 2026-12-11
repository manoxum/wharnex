package sourcepaths

import (
	"errors"
	"fmt"
	"path/filepath"
	"sort"
	"strings"
)

func Patch(patch string) []string {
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
	values := make([]string, 0, len(paths))
	for value := range paths {
		values = append(values, value)
	}
	sort.Strings(values)
	return values
}

func RuntimeOwned(relative string) bool {
	relative = filepath.ToSlash(filepath.Clean(relative))
	return relative == ".harness" || strings.HasPrefix(relative, ".harness/")
}

func Contained(root, relative string) (string, error) {
	if strings.ContainsAny(relative, "\x00\r\n") {
		return "", errors.New("unsafe self-evolution path")
	}
	absolute := filepath.Join(root, relative)
	rel, err := filepath.Rel(root, absolute)
	if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return "", fmt.Errorf("self-evolution path escapes root: %s", relative)
	}
	return absolute, nil
}
