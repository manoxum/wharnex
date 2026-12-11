package gitremote

import (
	"context"

	"kernl.local/harness/backend/internal/gitops"
)

// Transport is the host-owned Git boundary. Credentials remain inside its adapter.
type Transport interface {
	Run(context.Context, string, gitops.HostRequest) (gitops.HostResult, error)
	CreateRelease(context.Context, gitops.HostRequest) (string, error)
}
