package terminalowner_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/sandbox"
)

func TestDaemonLocatesOriginalShellAfterClientDetach(t *testing.T) {
	t.Setenv("HOME", t.TempDir()) // Keep the real shell independent of the operator’s startup scripts.
	root, err := os.MkdirTemp("", "whx-owner-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(root)
	socket := filepath.Join(root, "terminal.sock")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go func() { _ = sandbox.ServeHostPTYBridge(ctx, socket) }()
	wait(t, func() bool { _, err := os.Stat(socket); return err == nil })
	t.Setenv("HARNESS_HOST_PTY_SOCKET", socket)
	terminal, err := (&sandbox.HostRunner{}).StartInteractive(sandbox.Workspace{Path: root}, sandbox.TerminalOptions{ID: "pty_original", Cwd: ".", Cols: 80, Rows: 24}, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	// Test-only shell fixture: record its PID without inspecting command output or environment.
	pidFile := filepath.Join(root, "shell-pid")
	if err := terminal.Write([]byte(fmt.Sprintf("printf '%%s' \"$$\" > '%s'\n", pidFile))); err != nil {
		t.Fatal(err)
	}
	var pid int
	wait(t, func() bool {
		b, _ := os.ReadFile(pidFile)
		pid, _ = strconv.Atoi(strings.TrimSpace(string(b)))
		return pid > 1
	})
	if err := terminal.(sandbox.DetachableTerminal).Detach(); err != nil {
		t.Fatal(err)
	}
	locate := func(project string, shell int) string {
		t.Helper()
		conn, err := net.DialTimeout("unix", socket, time.Second)
		if err != nil {
			t.Fatal(err)
		}
		defer conn.Close()
		_ = conn.SetDeadline(time.Now().Add(time.Second))
		if err := json.NewEncoder(conn).Encode(map[string]any{"type": "locate_cli_owner", "root": project, "pid": shell}); err != nil {
			t.Fatal(err)
		}
		var reply struct{ Type, ID string }
		if err := json.NewDecoder(conn).Decode(&reply); err != nil {
			t.Fatal(err)
		}
		if reply.Type != "cli_owner" {
			t.Fatalf("unexpected reply: %+v", reply)
		}
		return reply.ID
	}
	if id := locate(root, pid); id != "pty_original" {
		t.Fatalf("lost original shell: %q", id)
	}
	if id := locate(root+"-other", pid); id != "" {
		t.Fatalf("cross-project lookup: %q", id)
	}
	if id := locate(root, pid+10000000); id != "" {
		t.Fatalf("external shell adopted: %q", id)
	}
	attached, err := (&sandbox.HostRunner{}).StartInteractive(sandbox.Workspace{Path: root}, sandbox.TerminalOptions{ID: "pty_original", Reconnect: true, Cols: 80, Rows: 24}, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	_ = attached.Close()
}

func wait(t *testing.T, ready func() bool) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for !ready() {
		if time.Now().After(deadline) {
			t.Fatal("fixture timed out")
		}
		time.Sleep(10 * time.Millisecond)
	}
}
