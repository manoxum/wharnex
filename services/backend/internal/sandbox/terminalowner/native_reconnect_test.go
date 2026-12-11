package terminalowner_test

import (
	"errors"
	"testing"

	"kernl.local/harness/backend/internal/sandbox"
)

func TestNativeMissingTerminalNeverStartsAnotherShell(t *testing.T) {
	t.Setenv("HARNESS_HOST_PTY_SOCKET", "")
	runner := sandbox.NewHostRunner()
	_, err := runner.StartInteractive(sandbox.Workspace{Path: t.TempDir()}, sandbox.TerminalOptions{Reconnect: true, ID: "pty_expired"}, nil, nil)
	if !errors.Is(err, sandbox.ErrTerminalExpired) {
		t.Fatalf("expected expired terminal instead of blank shell: %v", err)
	}
}
