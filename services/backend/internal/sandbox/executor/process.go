package executor

import (
	"context"
	"errors"
	"fmt"
	"os/exec"
	"slices"
	"strings"
	"time"

	"kernl.local/harness/backend/internal/sandbox/contracts"
)

func commandPreparationError(runCtx context.Context, timeout time.Duration, phase string, cause error) error {
	if errors.Is(runCtx.Err(), context.Canceled) {
		return context.Canceled
	}
	if errors.Is(runCtx.Err(), context.DeadlineExceeded) {
		return fmt.Errorf("%w after %s during %s: %v", contracts.ErrCommandPreparationTimeout, timeout, phase, cause)
	}
	return cause
}
func exitCode(err error) int {
	if err == nil {
		return 0
	}
	var exitErr *exec.ExitError
	if errors.As(err, &exitErr) {
		return exitErr.ExitCode()
	}
	var execErr *exec.Error
	if errors.As(err, &execErr) && errors.Is(execErr.Err, exec.ErrNotFound) {
		return 127
	}
	return -1
}

// processStderr preserves failures that happen before a child process exists.
// exec.Cmd cannot write those errors to the child's stderr stream, so without
// this normalization callers see only exit -1 with an empty diagnostic and
// cannot distinguish a missing host tool from a source regression.
func processStderr(captured string, runErr error) string {
	if strings.TrimSpace(captured) != "" || runErr == nil {
		return limit(captured)
	}
	return limit(runErr.Error())
}

func containsInt(values []int, target int) bool {
	return slices.Contains(values, target)
}

func limit(s string) string {
	const max = 200000
	if len(s) > max {
		return s[:max] + "\n…[truncated]"
	}
	return s
}

func firstErr(a, b error) error {
	if a != nil {
		return a
	}
	return b
}
