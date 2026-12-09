package godependencies

import (
	"os"
	"path/filepath"
)

func nearestGoModuleRoot(sourceRoot, start string) (string, bool) {
	root := filepath.Clean(sourceRoot)
	current := filepath.Clean(start)
	for {
		if _, err := os.Stat(filepath.Join(current, "go.mod")); err == nil {
			return current, true
		}
		if current == root {
			return "", false
		}
		parent := filepath.Dir(current)
		if parent == current {
			return "", false
		}
		current = parent
	}
}

func Requires(argv []string) bool {
	if len(argv) < 2 || filepath.Base(argv[0]) != "go" {
		return false
	}
	switch argv[1] {
	case "build", "install", "list", "run", "test", "vet":
		return true
	default:
		return false
	}
}

func Hydrates(argv []string) bool {
	if Requires(argv) {
		return true
	}
	return len(argv) >= 3 && filepath.Base(argv[0]) == "go" && argv[1] == "mod" && argv[2] == "download"
}
