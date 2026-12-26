package hostrepo

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

func readingRepository(t *testing.T) (string, func(...string), func(string, string)) {
	t.Helper()
	root := t.TempDir()
	run := func(args ...string) {
		t.Helper()
		if output, err := exec.Command("git", append([]string{"-C", root}, args...)...).CombinedOutput(); err != nil {
			t.Fatalf("git %v: %v: %s", args, err, output)
		}
	}
	// An old timestamp, so that a reading is not refused as too recent.
	write := func(name, content string) {
		t.Helper()
		path := filepath.Join(root, name)
		if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
		settled := time.Now().Add(-time.Minute)
		if err := os.Chtimes(path, settled, settled); err != nil {
			t.Fatal(err)
		}
	}
	run("init", "-q", "-b", "main")
	run("config", "user.name", "Tester")
	run("config", "user.email", "test@example.invalid")
	for i := range 3 {
		write("file.txt", strings.Repeat("line\n", i+4)) // sizes differ: Git ignores an edit that keeps size and time
		run("add", ".")
		run("commit", "-qm", fmt.Sprintf("commit %d", i))
	}
	return root, run, write
}

func TestHistoryIsReusedOnlyWhileRefsAndHeadAreTheSame(t *testing.T) {
	root, run, _ := readingRepository(t)
	ctx := context.Background()
	var readings Readings
	check := func(step string) {
		t.Helper()
		topology, err := Inspect(ctx, root)
		if err != nil {
			t.Fatal(err)
		}
		var want History
		want.Branches, _ = Branches(ctx, root)
		want.Tags, _ = Tags(ctx, root, historyLimit)
		want.Commits, _ = Log(ctx, root, historyLimit)
		for _, pass := range []string{"first", "reused"} {
			if got := readings.History(ctx, topology); !reflect.DeepEqual(got, want) {
				t.Fatalf("%s, %s: got %+v, want %+v", step, pass, got, want)
			}
		}
	}
	check("initial")
	for _, step := range [][]string{
		{"branch", "other", "HEAD~1"},
		{"switch", "-q", "other"},
		{"switch", "-q", "--detach", "main"},
		{"switch", "-q", "--detach", "main~1"},
		{"switch", "-q", "main"},
		{"remote", "add", "origin", "https://example.invalid/x.git"},
		{"update-ref", "refs/remotes/origin/main", "HEAD~2"},
		{"config", "branch.main.remote", "origin"},
		{"config", "branch.main.merge", "refs/heads/main"},
		{"update-ref", "refs/remotes/origin/main", "HEAD"},
		{"tag", "-am", "release", "v1"},
		{"commit", "-q", "--amend", "-m", "reworded"},
		{"reset", "-q", "--soft", "HEAD~1"},
	} {
		run(step...)
		check(fmt.Sprint(step))
	}

	// The same state is served from memory, and callers cannot alter it.
	topology, _ := Inspect(ctx, root)
	held := readings.history.entries[topology.Root]
	held.value.Commits[0].Subject = "from memory"
	first := readings.History(ctx, topology)
	if first.Commits[0].Subject != "from memory" {
		t.Fatal("an unchanged repository was read again")
	}
	first.Commits[0].Subject = "altered by the caller"
	if again := readings.History(ctx, topology); again.Commits[0].Subject != "from memory" {
		t.Fatal("a caller altered the held reading")
	}
}

func TestWorktreeStatsAreReusedOnlyWhileChangedFilesAreTheSame(t *testing.T) {
	root, run, write := readingRepository(t)
	ctx := context.Background()
	var readings Readings
	read := func() map[string]DiffStat {
		t.Helper()
		topology, err := Inspect(ctx, root)
		if err != nil {
			t.Fatal(err)
		}
		working, err := Working(ctx, root)
		if err != nil {
			t.Fatal(err)
		}
		return readings.WorktreeStats(ctx, topology, working)
	}
	check := func(step string) {
		t.Helper()
		want := WorktreeStats(ctx, root)
		for _, pass := range []string{"first", "reused"} {
			if got := read(); !reflect.DeepEqual(got, want) {
				t.Fatalf("%s, %s: got %v, want %v", step, pass, got, want)
			}
		}
	}
	check("clean")
	write("file.txt", "a\nb\n")
	check("edited")
	write("file.txt", "a\nb\nc\n")
	check("edited again")
	write("new.txt", "one\n")
	check("untracked file")
	run("add", ".")
	check("staged")
	run("commit", "-qm", "all")
	check("committed")
	write("file.txt", "z\n")
	check("edited after the commit")

	root = must(filepath.EvalSymlinks(root))
	for key, held := range readings.stats.entries {
		held.value["file.txt"] = DiffStat{Additions: 99}
		readings.stats.entries[key] = held
	}
	if got := read()["file.txt"].Additions; got != 99 {
		t.Fatalf("unchanged files were counted again: %d", got)
	}
	for key, held := range readings.stats.entries {
		held.expires = time.Now().Add(-time.Second)
		readings.stats.entries[key] = held
	}
	if got := read()["file.txt"].Additions; got != 1 {
		t.Fatalf("an expired count was served: %d", got)
	}

	// A file written this instant may change again under the same timestamp.
	if err := os.WriteFile(filepath.Join(root, "file.txt"), []byte("q\nr\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	future := time.Now().Add(time.Second)
	if err := os.Chtimes(filepath.Join(root, "file.txt"), future, future); err != nil {
		t.Fatal(err)
	}
	before := readings.stats.entries
	read()
	for key := range before {
		if readings.stats.entries[key].value["file.txt"].Additions == 2 {
			t.Fatal("an unsettled file was remembered")
		}
	}
}

func TestReadingsAreBounded(t *testing.T) {
	var held memo[int]
	for i := range maxReadings + 5 {
		held.put(fmt.Sprint(i), [32]byte{}, 0, i)
		held.get("0", [32]byte{})
	}
	if _, kept := held.get("0", [32]byte{}); len(held.entries) != maxReadings || !kept {
		t.Fatalf("held %d readings, most used kept: %v", len(held.entries), kept)
	}
}

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}
