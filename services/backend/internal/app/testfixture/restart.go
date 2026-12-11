package testfixture

import (
	"os"
	"path/filepath"
	"testing"
)

func RestartRoot(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	WriteRestart(t, filepath.Join(root, "Makefile"), "all:\n\t@true\n", 0o644)
	WriteRestart(t, filepath.Join(root, "services", "backend", "go.mod"), "module example.invalid/fake\n", 0o644)
	WriteRestart(t, filepath.Join(root, "services", "desktop", "package.json"), "{}\n", 0o644)
	WriteRestart(t, filepath.Join(root, "scripts", "self-restart.sh"), "#!/usr/bin/env sh\nexit 0\n", 0o755)
	WriteRestart(t, filepath.Join(root, "scripts", "start.sh"), "#!/usr/bin/env sh\nexit 0\n", 0o755)
	WriteRestart(t, filepath.Join(root, "scripts", "stop.sh"), "#!/usr/bin/env sh\nexit 0\n", 0o755)
	WriteRestart(t, filepath.Join(root, "scripts", "stack.sh"), "#!/usr/bin/env sh\nexit 0\n", 0o755)
	return root
}

func WriteRestart(t *testing.T, path, content string, mode os.FileMode) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), mode); err != nil {
		t.Fatal(err)
	}
}

func RestartStatusDir(t *testing.T, state string) string {
	t.Helper()
	base := filepath.Join(state, "self-evolution")
	if err := os.MkdirAll(base, 0o700); err != nil {
		t.Fatal(err)
	}
	return base
}
