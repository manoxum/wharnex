package executionbase

import (
	"archive/zip"
	"os"
	"path/filepath"
	"testing"
)

func archiveFixture(t *testing.T) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "context.zip")
	file, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	writer := zip.NewWriter(file)
	entry, err := writer.Create("./source.txt")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = entry.Write([]byte("historical\n")); err != nil {
		t.Fatal(err)
	}
	if err = writer.Close(); err != nil {
		t.Fatal(err)
	}
	if err = file.Close(); err != nil {
		t.Fatal(err)
	}
	return path
}

func TestEvidenceRequiresReadAndBarrierPathsButAdmitsCreatedFiles(t *testing.T) {
	archive := archiveFixture(t)
	for _, test := range []struct {
		name, archive     string
		required, created []string
		want              bool
	}{
		{"historical", archive, []string{"source.txt"}, nil, true},
		{"created", archive, []string{"source.txt", "new.txt"}, []string{"new.txt"}, true},
		{"missing read or barrier", archive, []string{"source.txt", "missing.txt"}, nil, false},
		{"no archive", "", []string{"new.txt"}, []string{"new.txt"}, false},
		{"directory", t.TempDir(), nil, nil, false},
	} {
		t.Run(test.name, func(t *testing.T) {
			if got := CanReconcile(test.archive, test.required, test.created); got != test.want {
				t.Fatalf("CanReconcile = %v, want %v", got, test.want)
			}
		})
	}
}

func TestStaleBaseKeepsHistoricalContentAndSkipsPlanCreatedHostFiles(t *testing.T) {
	host := t.TempDir()
	for name, text := range map[string]string{"source.txt": "host edit\n", "dependency.txt": "dependency\n", "new.txt": "must not be resurrected\n"} {
		if err := os.WriteFile(filepath.Join(host, name), []byte(text), 0600); err != nil {
			t.Fatal(err)
		}
	}
	root, cleanup, err := Prepare(host, archiveFixture(t), []string{"new.txt"}, true)
	if err != nil {
		t.Fatal(err)
	}
	defer cleanup()
	if root == host {
		t.Fatal("stale execution must use an isolated tree")
	}
	for name, want := range map[string]string{"source.txt": "historical\n", "dependency.txt": "dependency\n"} {
		data, err := os.ReadFile(filepath.Join(root, name))
		if err != nil || string(data) != want {
			t.Fatalf("%s = %q, %v; want %q", name, data, err, want)
		}
	}
	if _, err := os.Stat(filepath.Join(root, "new.txt")); !os.IsNotExist(err) {
		t.Fatalf("created host path leaked into base: %v", err)
	}
	cleanup()
	if _, err := os.Stat(root); !os.IsNotExist(err) {
		t.Fatalf("temporary tree survives cleanup: %v", err)
	}
}

func TestCurrentBaseNeedsNoArchiveAndCleanupPreservesTheHost(t *testing.T) {
	host := t.TempDir()
	root, cleanup, err := Prepare(host, "", nil, false)
	if err != nil || root != host {
		t.Fatalf("Prepare = %q, %v", root, err)
	}
	cleanup()
	if _, err := os.Stat(host); err != nil {
		t.Fatal(err)
	}
	if _, _, err := Prepare(host, "", nil, true); err == nil {
		t.Fatal("stale execution accepted no immutable evidence")
	}
}
