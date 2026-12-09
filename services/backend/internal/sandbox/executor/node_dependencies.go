package executor

import (
	"context"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/filecopy"
	"kernl.local/harness/backend/internal/sandbox/godependencies"
	"kernl.local/harness/backend/internal/sandbox/nodecontext"
)

func prepareNodeDependenciesContext(ctx context.Context, workspace contracts.Workspace, command domain.CommandSpec) error {
	return nodecontext.Prepare(ctx, nodecontext.Paths{Path: workspace.Path, SourcePath: workspace.SourcePath}, command, contracts.Cwd, filecopy.TreeContext)
}

func requiresLocalNodeDependencies(argv []string) bool { return nodecontext.RequiresDependencies(argv) }

func prepareCommandDependencies(workspace contracts.Workspace, command domain.CommandSpec) error {
	return prepareCommandDependenciesContext(context.Background(), workspace, command)
}

func prepareCommandDependenciesContext(ctx context.Context, workspace contracts.Workspace, command domain.CommandSpec) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	if workspace.SourcePath == "" {
		return nil
	}
	if godependencies.Requires(command.Argv) || (command.Network && godependencies.Hydrates(command.Argv)) {
		if err := godependencies.PrepareContext(ctx, workspace, command); err != nil {
			return err
		}
	}
	return prepareNodeDependenciesContext(ctx, workspace, command)
}
