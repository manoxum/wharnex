package testfixture

import (
	"kernl.local/harness/backend/internal/projectstate"
	"os"
	"path/filepath"
	"testing"
)

func Root(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	Populate(t, root)
	return root
}

func Populate(t *testing.T, root string) {
	t.Helper()
	Write(t, filepath.Join(root, "Makefile"), "all:\n\t@true\n", 0o644)
	Write(t, filepath.Join(root, "services", "backend", "go.mod"), "module example.invalid/fake\n", 0o644)
	Write(t, filepath.Join(root, "services", "desktop", "package.json"), "{}\n", 0o644)
	Write(t, filepath.Join(root, "scripts", "self-restart.sh"), "#!/usr/bin/env sh\nexit 0\n", 0o755)
	Write(t, filepath.Join(root, "scripts", "start.sh"), "#!/usr/bin/env sh\nexit 0\n", 0o755)
	Write(t, filepath.Join(root, "scripts", "stop.sh"), "#!/usr/bin/env sh\nexit 0\n", 0o755)
	Write(t, filepath.Join(root, "scripts", "stack.sh"), "#!/usr/bin/env sh\nexit 0\n", 0o755)
}

func Write(t *testing.T, path, content string, mode os.FileMode) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), mode); err != nil {
		t.Fatal(err)
	}
}

func AssertFile(t *testing.T, path, expected string) {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if string(data) != expected {
		t.Fatalf("%s = %q, expected %q", path, string(data), expected)
	}
}

func State(t *testing.T, root string) string {
	t.Helper()
	state, err := projectstate.Ensure(root)
	if err != nil {
		t.Fatal(err)
	}
	return state
}
