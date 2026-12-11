package executor

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"kernl.local/harness/backend/internal/sandbox/containeridentity"
	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/hostshell"
	"kernl.local/harness/backend/internal/sandbox/platformpty"
	"kernl.local/harness/backend/internal/sandbox/ptybridge"
	"kernl.local/harness/backend/internal/sandbox/terminalcontainers"
)

func startProcessTerminal(cmd *exec.Cmd, options contracts.TerminalOptions, cleanup func(), onOutput func([]byte), onExit func(int, error)) (contracts.InteractiveTerminal, error) {
	return platformpty.Start(cmd, options.Cols, options.Rows, cleanup, onOutput, onExit)
}

func (r *HostRunner) StartInteractive(workspace contracts.Workspace, options contracts.TerminalOptions, onOutput func([]byte), onExit func(int, error)) (contracts.InteractiveTerminal, error) {
	if socketPath := strings.TrimSpace(os.Getenv("HARNESS_HOST_PTY_SOCKET")); socketPath != "" {
		return ptybridge.Open(socketPath, workspace, options, onOutput, onExit)
	}
	if options.Reconnect {
		return nil, &ptybridge.TerminalExpiredError{}
	}
	cmd, err := hostshell.Command(workspace, options)
	if err != nil {
		return nil, err
	}
	return startProcessTerminal(cmd, options, nil, onOutput, onExit)
}

func (r *LocalRunner) StartInteractive(workspace contracts.Workspace, options contracts.TerminalOptions, onOutput func([]byte), onExit func(int, error)) (contracts.InteractiveTerminal, error) {
	cmd, err := hostshell.Command(workspace, options)
	if err != nil {
		return nil, err
	}
	return startProcessTerminal(cmd, options, nil, onOutput, onExit)
}

func (r *DockerRunner) StartInteractive(workspace contracts.Workspace, options contracts.TerminalOptions, onOutput func([]byte), onExit func(int, error)) (contracts.InteractiveTerminal, error) {
	if _, err := contracts.Cwd(workspace.Path, options.Cwd); err != nil {
		return nil, err
	}
	if _, err := exec.LookPath("docker"); err != nil {
		return nil, errors.New("docker CLI not found; build/install Docker or use explicitly-enabled local dev sandbox")
	}
	if err := refuseDockerSocketActivation(); err != nil {
		return nil, err
	}
	imageCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := ensureLocalRunnerImage(imageCtx, r.image); err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Join(workspace.Path, ".kernl", "go-build"), 0o700); err != nil {
		return nil, fmt.Errorf("prepare sandbox build cache: %w", err)
	}
	network := "none"
	if options.Network {
		network = "bridge"
	}
	containerCwd := "/workspace"
	if options.Cwd != "" && options.Cwd != "." {
		containerCwd += "/" + filepath.ToSlash(filepath.Clean(options.Cwd))
	}
	name := terminalcontainers.Prefix + hostshell.SessionName(options.ID)
	limits := CurrentRunnerLimits()
	args := []string{"run", "--rm", "--interactive", "--tty", "--name", name, "--read-only", "--network", network,
		"--cap-drop", "ALL", "--security-opt", "no-new-privileges:true",
		"--pids-limit", strconv.Itoa(limits.Pids), "--memory", limits.Memory, "--cpus", limits.CPUs,
		"--tmpfs", "/tmp:rw,exec,nosuid,nodev,size=" + limits.TmpfsSize,
		"--env", "HOME=/tmp/kernl-home", "--env", "XDG_CACHE_HOME=/tmp/cache",
		"--env", "GOCACHE=" + workspaceGoBuildCache, "--env", "GOMODCACHE=/workspace/.kernl/go-mod",
		"--env", "npm_config_cache=/tmp/npm", "--env", "TERM=xterm-256color", "--env", "COLORTERM=truecolor",
		"--user", containeridentity.User(os.Getuid(), os.Getgid()),
		"--volume", workspace.Path + ":/workspace:rw", "--workdir", containerCwd,
	}
	if ownerRoot := strings.TrimSpace(os.Getenv("WHARNESS_ROOT")); ownerRoot != "" {
		args = append(args, "--label", "wharness.role=terminal", "--label", "wharness.root="+filepath.Clean(ownerRoot))
	}
	if stackID := strings.TrimSpace(os.Getenv("WHARNESS_STACK_ID")); stackID != "" {
		args = append(args, "--label", "wharness.stack="+stackID)
	}
	if !options.Network {
		args = append(args, "--env", "GOPROXY=off")
	}
	args = append(args, r.image, "/bin/bash", "--login", "-i")
	cleanup := func() {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = exec.CommandContext(ctx, "docker", "rm", "-f", name).Run()
	}
	return startProcessTerminal(exec.Command("docker", args...), options, cleanup, onOutput, onExit)
}

var _ contracts.InteractiveTerminalRunner = (*DockerRunner)(nil)
var _ contracts.InteractiveTerminalRunner = (*LocalRunner)(nil)
var _ contracts.InteractiveTerminalRunner = (*HostRunner)(nil)

func (r *DockerRunner) ReclaimInteractiveTerminals(ctx context.Context, ownerRoot, tempRoot string) (int, error) {
	return terminalcontainers.Reclaim(ctx, ownerRoot, tempRoot)
}
