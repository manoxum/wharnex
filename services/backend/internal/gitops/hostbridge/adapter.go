package hostbridge

import (
	"context"

	"kernl.local/harness/backend/internal/gitops"
)

// Transport composes the bounded host socket and host-owned release credentials.
type Transport struct{}

func (Transport) Run(ctx context.Context, socket string, request gitops.HostRequest) (gitops.HostResult, error) {
	return RunHostGit(ctx, socket, request)
}

func (Transport) CreateRelease(ctx context.Context, request gitops.HostRequest) (string, error) {
	return CreateGitHubRelease(ctx, request)
}
