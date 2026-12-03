package terminalowner

import "testing"

func TestLocateExactLiveRegisteredShell(t *testing.T) {
	entries := []Entry{{ID: "pty_original", Root: "/project", PID: 41}, {ID: "pty_other", Root: "/project", PID: 51}}
	if got := Locate(entries, "/project", 41); got != "pty_original" {
		t.Fatalf("lost original PTY: %q", got)
	}
	for _, query := range []struct {
		root string
		pid  int
	}{{"/other", 41}, {"/project", 42}, {"relative", 41}, {"/project/../project", 41}, {"/project", 1}} {
		if got := Locate(entries, query.root, query.pid); got != "" {
			t.Fatalf("adopted unrelated owner: %q", got)
		}
	}
	entries[0].Exited = true
	if Locate(entries, "/project", 41) != "" {
		t.Fatal("adopted exited shell")
	}
	entries[0].Exited = false
	entries = append(entries, entries[0])
	if Locate(entries, "/project", 41) != "" {
		t.Fatal("adopted ambiguous shell")
	}
}
