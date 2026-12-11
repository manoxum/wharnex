package activation

import (
	"sort"
	"strings"
)

func FromPatches(patches []string) []string {
	paths := make([]string, 0)
	for _, patch := range patches {
		paths = append(paths, PatchPaths(patch)...)
	}
	return FromPaths(paths)
}

// FromPaths maps changed repository paths to the runtime components
// that must be recreated for those paths to take effect.
func FromPaths(paths []string) []string {
	impacts := map[string]struct{}{}
	for _, path := range paths {
		path = strings.ReplaceAll(path, `\`, "/")
		if terminalActivationPath(path) {
			impacts["terminal"] = struct{}{}
		}
		switch {
		case strings.HasPrefix(path, "services/backend/"), strings.HasPrefix(path, "schemas/"):
			impacts["backend"] = struct{}{}
		case strings.HasPrefix(path, "services/frontend/"):
			impacts["frontend"] = struct{}{}
		case strings.HasPrefix(path, "services/webapp/"):
			impacts["webapp"] = struct{}{}
		case strings.HasPrefix(path, "services/gateway/"):
			impacts["gateway"] = struct{}{}
		case strings.HasPrefix(path, "services/desktop/"):
			impacts["desktop"] = struct{}{}
		case strings.HasPrefix(path, "services/tunnel/"):
			impacts["tunnel"] = struct{}{}
		case path == "compose.yml", strings.HasPrefix(path, "docker/"):
			impacts["backend"] = struct{}{}
			impacts["frontend"] = struct{}{}
			impacts["webapp"] = struct{}{}
			impacts["gateway"] = struct{}{}
			impacts["tunnel"] = struct{}{}
		}
	}
	return uniqueSorted(impacts)
}

func terminalActivationPath(path string) bool {
	return strings.HasPrefix(path, "services/backend/cmd/terminald/") ||
		strings.HasPrefix(path, "services/backend/internal/sandbox/hostpty_") ||
		path == "services/backend/internal/sandbox/terminal.go" ||
		path == "services/backend/internal/sandbox/terminal_bash_init.go" ||
		path == "services/backend/internal/sandbox/terminal_zsh_init.go" ||
		strings.HasPrefix(path, "services/backend/internal/sandbox/terminal_history") ||
		strings.HasPrefix(path, "services/backend/internal/sandbox/terminalinit/") ||
		strings.HasPrefix(path, "services/backend/internal/sandbox/platformpty/") ||
		strings.HasPrefix(path, "services/backend/internal/sandbox/terminalowner/") ||
		strings.HasPrefix(path, "services/backend/internal/sandbox/hostshell/") ||
		strings.HasPrefix(path, "services/backend/internal/sandbox/ptybridge/") ||
		path == "services/backend/internal/sandbox/contracts/terminal.go" ||
		path == "services/backend/internal/sandbox/contracts/workspace.go" ||
		path == "services/backend/internal/sandbox/contracts/cwd.go"
}

func Merge(groups ...[]string) []string {
	merged := map[string]struct{}{}
	for _, group := range groups {
		for _, impact := range group {
			merged[impact] = struct{}{}
		}
	}
	return uniqueSorted(merged)
}

func uniqueSorted(values map[string]struct{}) []string {
	result := make([]string, 0, len(values))
	for value := range values {
		result = append(result, value)
	}
	sort.Strings(result)
	return result
}
