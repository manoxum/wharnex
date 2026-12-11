package testfixture

import (
	"os"
	"path/filepath"
	"testing"
)

func Bootstrap(t *testing.T, root string) {
	t.Helper()
	for _, file := range []string{"location.sh", "environment.sh", "readiness.sh"} {
		data, err := os.ReadFile(filepath.Join("../../../../scripts/project-state", file))
		if err != nil {
			t.Fatal(err)
		}
		Write(t, filepath.Join(root, "scripts/project-state", file), string(data), 0o755)
	}
}
