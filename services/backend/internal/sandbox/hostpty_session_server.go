package sandbox

import (
	"context"

	"kernl.local/harness/backend/internal/sandbox/ptybridge"
)

// ServeHostPTYBridge owns the human terminal sidecar. It never accepts model plans.
func ServeHostPTYBridge(ctx context.Context, socketPath string) error {
	return ptybridge.Serve(ctx, socketPath)
}

var ErrTerminalExpired = ptybridge.ErrTerminalExpired
var ErrTerminalDaemonUnavailable = ptybridge.ErrTerminalDaemonUnavailable

type TerminalExpiredError = ptybridge.TerminalExpiredError
