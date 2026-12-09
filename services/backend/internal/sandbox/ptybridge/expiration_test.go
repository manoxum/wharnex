package ptybridge_test

import (
	"context"
	"errors"
	"path/filepath"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/executor"
	"kernl.local/harness/backend/internal/sandbox/ptybridge"
)

func TestHostPTYRestartRejectsExpiredReconnect(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	t.Setenv("WHARNESS_ROOT", t.TempDir())
	socketPath := filepath.Join(t.TempDir(), "terminal.sock")
	workspace := contracts.Workspace{Path: t.TempDir()}
	t.Setenv("HARNESS_HOST_PTY_SOCKET", socketPath)
	start := func() (context.CancelFunc, <-chan error) {
		ctx, cancel := context.WithCancel(context.Background())
		done := make(chan error, 1)
		go func() { done <- ptybridge.Serve(ctx, socketPath) }()
		waitForHostPTYSocket(t, socketPath)
		return cancel, done
	}
	cancel, done := start()
	first, err := (&executor.HostRunner{}).StartInteractive(workspace, contracts.TerminalOptions{ID: "pty_expired", Cwd: ".", Cols: 80, Rows: 24}, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	firstGeneration := first.(interface{ TerminalGeneration() string }).TerminalGeneration()
	_ = first.(contracts.DetachableTerminal).Detach()
	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("sidecar did not stop")
	}
	cancel, done = start()
	defer func() { cancel(); <-done }()
	_, err = (&executor.HostRunner{}).StartInteractive(workspace, contracts.TerminalOptions{ID: "pty_expired", Reconnect: true, Cwd: ".", Cols: 80, Rows: 24}, nil, nil)
	if !errors.Is(err, ptybridge.ErrTerminalExpired) {
		t.Fatalf("reconnect error = %v", err)
	}
	var expired *ptybridge.TerminalExpiredError
	if !errors.As(err, &expired) || expired.Generation == "" || expired.Generation == firstGeneration {
		t.Fatalf("missing new daemon generation: %v", err)
	}
}
