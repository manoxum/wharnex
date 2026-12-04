package worktreestats

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestCountLinesMirrorsGitNumstat(t *testing.T) {
	cases := []struct {
		name, content string
		lines         int
		binary        bool
	}{
		{"empty", "", 0, false},
		{"terminated", "a\nb\n", 2, false},
		{"unterminated", "a\nb", 2, false},
		{"crlf", "a\r\nb", 2, false},
		{"nul", "x\x00y\n", 0, true},
		{"nul after sniff window", strings.Repeat("a", binarySniffBytes) + "\x00\n", 1, false},
	}
	for _, tc := range cases {
		lines, binary, err := countLines(strings.NewReader(tc.content))
		if err != nil || lines != tc.lines || binary != tc.binary {
			t.Errorf("%s: got lines=%d binary=%v err=%v, want %d %v", tc.name, lines, binary, err, tc.lines, tc.binary)
		}
	}
}

func TestCountUntrackedCountsSymlinksAndRecountsChangedFiles(t *testing.T) {
	root := t.TempDir()
	file := filepath.Join(root, "new.txt")
	if err := os.WriteFile(file, []byte("one\ntwo\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink("target", filepath.Join(root, "link")); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(root, "nested"), 0o700); err != nil {
		t.Fatal(err)
	}
	stats := map[string]Stat{}
	countUntracked(root, []string{"new.txt", "link", "nested/", "missing.txt"}, stats)
	if stats["new.txt"].Additions != 2 || stats["link"].Additions != 1 || len(stats) != 2 {
		t.Fatalf("unexpected first count: %+v", stats)
	}
	// Same size, new mtime: the cached count must not be reused.
	if err := os.WriteFile(file, []byte("one\n\n\n\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	later := time.Now().Add(time.Minute)
	if err := os.Chtimes(file, later, later); err != nil {
		t.Fatal(err)
	}
	stats = map[string]Stat{}
	countUntracked(root, []string{"new.txt"}, stats)
	if stats["new.txt"].Additions != 4 {
		t.Fatalf("changed file was not recounted: %+v", stats)
	}
	if cached := untrackedCounts.previous(root); len(cached) != 1 {
		t.Fatalf("cache kept paths the last read did not see: %+v", cached)
	}
}
