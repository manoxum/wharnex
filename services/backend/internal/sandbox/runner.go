package sandbox

import (
	"context"

	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/executor"
	"kernl.local/harness/backend/internal/sandbox/nodecontext"
	"kernl.local/harness/backend/internal/sandbox/patchreplay"
)

var ErrOfflineDependenciesUnavailable = contracts.ErrOfflineDependenciesUnavailable
var ErrNodeDependenciesUnavailable = nodecontext.ErrUnavailable
var ErrNodeDependencyAcquisition = nodecontext.ErrAcquisition
var ErrSandboxToolUnavailable = contracts.ErrSandboxToolUnavailable
var ErrCommandPreparationTimeout = contracts.ErrCommandPreparationTimeout

type Workspace = contracts.Workspace

type Runner = contracts.Runner

type StreamingRunner = contracts.StreamingRunner

// TerminalOptions describes a human-owned interactive terminal. Unlike model
// execution, its input is an opaque PTY byte stream rather than command argv.
type TerminalOptions = contracts.TerminalOptions
type InteractiveTerminal = contracts.InteractiveTerminal
type DetachableTerminal = contracts.DetachableTerminal

type InteractiveTerminalRunner = contracts.InteractiveTerminalRunner

type ReversePatchRunner = contracts.ReversePatchRunner

type ProjectScopedRunner = contracts.ProjectScopedRunner

// PrepareExecutionWorkspace prepares executionRoot while keeping project-scoped
// resources bound to projectPath. It is the call site every execution should
// use: passing the two paths separately is what keeps an immutable-base
// execution sharing the project's own dependency cache.
func PrepareExecutionWorkspace(ctx context.Context, runner Runner, executionRoot, projectPath string) (Workspace, error) {
	return contracts.PrepareExecutionWorkspace(ctx, runner, executionRoot, projectPath)
}

type StreamCallback = contracts.StreamCallback
type LocalRunner = executor.LocalRunner
type HostRunner = executor.HostRunner
type DockerRunner = executor.DockerRunner

func NewLocalRunner() *LocalRunner               { return executor.NewLocalRunner() }
func NewHostRunner() *HostRunner                 { return executor.NewHostRunner() }
func NewDockerRunner(image string) *DockerRunner { return executor.NewDockerRunner(image) }
func NewDockerRunnerWithDependencyCache(image, cache string) *DockerRunner {
	return executor.NewDockerRunnerWithDependencyCache(image, cache)
}

// ErrThreeWayReplayUnavailable preserves the unsupported-Git fallback identity.
var ErrThreeWayReplayUnavailable = patchreplay.ErrUnavailable

type RunnerLimits = executor.RunnerLimits

func CurrentRunnerLimits() RunnerLimits { return executor.CurrentRunnerLimits() }
