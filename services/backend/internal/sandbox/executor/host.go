package executor

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/patchapply"
	"kernl.local/harness/backend/internal/sandbox/processcapture"
)

// HostRunner executes directly in the real project tree. It deliberately
// provides no isolation boundary. It is used by explicit Unprotected execution
// and by the human-only Editor Host terminal after its dedicated confirmation.
type HostRunner struct{}

func NewHostRunner() *HostRunner { return &HostRunner{} }

func (r *HostRunner) Prepare(_ context.Context, projectRoot string) (contracts.Workspace, error) {
	root, err := filepath.Abs(projectRoot)
	if err != nil {
		return contracts.Workspace{}, err
	}
	info, err := os.Stat(root)
	if err != nil || !info.IsDir() {
		return contracts.Workspace{}, errors.New("host project path must be an existing directory")
	}
	return contracts.Workspace{Path: root, SourcePath: root}, nil
}

func (r *HostRunner) Cleanup(contracts.Workspace) error { return nil }

func (r *HostRunner) ApplyPatch(ctx context.Context, workspace contracts.Workspace, patch string) (domain.CommandResult, error) {
	if _, err := exec.LookPath("git"); err != nil {
		return domain.CommandResult{}, errors.New("git executable not found")
	}
	file, err := os.CreateTemp("", "wharnex-host-patch-*.diff")
	if err != nil {
		return domain.CommandResult{}, err
	}
	path := file.Name()
	if _, err := file.WriteString(patch); err != nil {
		_ = file.Close()
		_ = os.Remove(path)
		return domain.CommandResult{}, err
	}
	if err := file.Close(); err != nil {
		_ = os.Remove(path)
		return domain.CommandResult{}, err
	}
	defer os.Remove(path)
	return patchapply.Apply(ctx, workspace, patch, path, 60, r)
}

func (r *HostRunner) ReversePatch(ctx context.Context, workspace contracts.Workspace, patch string) (domain.CommandResult, error) {
	if _, err := exec.LookPath("git"); err != nil {
		return domain.CommandResult{}, errors.New("git executable not found")
	}
	file, err := os.CreateTemp("", "wharnex-host-revert-*.diff")
	if err != nil {
		return domain.CommandResult{}, err
	}
	path := file.Name()
	if _, err := file.WriteString(patch); err != nil {
		_ = file.Close()
		_ = os.Remove(path)
		return domain.CommandResult{}, err
	}
	if err := file.Close(); err != nil {
		_ = os.Remove(path)
		return domain.CommandResult{}, err
	}
	defer os.Remove(path)
	check := domain.CommandSpec{Argv: []string{"git", "apply", "--reverse", "--check", path}, Cwd: ".", TimeoutSeconds: 60, ExpectedExitCodes: []int{0}}
	checked, err := r.Run(ctx, workspace, check)
	if err != nil || !checked.Success {
		if err != nil {
			return checked, err
		}
		return checked, fmt.Errorf("reverse patch check failed: %s", patchapply.Diagnostic(checked))
	}
	apply := check
	apply.Argv = []string{"git", "apply", "--reverse", path}
	result, err := r.Run(ctx, workspace, apply)
	if err != nil {
		return result, err
	}
	if !result.Success {
		return result, fmt.Errorf("reverse patch failed: %s", patchapply.Diagnostic(result))
	}
	return result, nil
}

func (r *HostRunner) Run(ctx context.Context, workspace contracts.Workspace, command domain.CommandSpec) (domain.CommandResult, error) {
	return r.RunStreaming(ctx, workspace, command, nil)
}

func (r *HostRunner) RunStreaming(ctx context.Context, workspace contracts.Workspace, command domain.CommandSpec, onOutput contracts.StreamCallback) (domain.CommandResult, error) {
	cwd, err := contracts.Cwd(workspace.Path, command.Cwd)
	if err != nil {
		return domain.CommandResult{}, err
	}
	if len(command.Argv) == 0 {
		return domain.CommandResult{}, errors.New("empty argv")
	}
	timeout := time.Duration(command.TimeoutSeconds) * time.Second
	if timeout <= 0 {
		timeout = 60 * time.Second
	}
	runCtx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	started := time.Now()
	cmd := exec.CommandContext(runCtx, command.Argv[0], command.Argv[1:]...)
	cmd.Dir = cwd
	cmd.Env = commandEnvironment(command)
	if len(command.Stdin) > 0 {
		cmd.Stdin = bytes.NewReader(command.Stdin)
	}
	stdout := processcapture.New("stdout", onOutput)
	stderr := processcapture.New("stderr", onOutput)
	cmd.Stdout = stdout
	cmd.Stderr = stderr
	err = cmd.Run()
	code := exitCode(err)
	result := domain.CommandResult{Argv: command.Argv, Cwd: command.Cwd, ExitCode: code, Stdout: limit(stdout.String()), Stderr: processStderr(stderr.String(), err), DurationMS: time.Since(started).Milliseconds()}
	result.Success = containsInt(command.ExpectedExitCodes, code) && runCtx.Err() == nil
	if runCtx.Err() == context.DeadlineExceeded {
		return result, fmt.Errorf("host command timeout after %s", timeout)
	}
	return result, nil
}

var _ contracts.Runner = (*HostRunner)(nil)
