package hostbridge

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"path/filepath"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
)

// Compatibility aliases preserve the shipped host bridge request contract.
type HostGitRequest = gitops.HostRequest

type HostGitResult = gitops.HostResult

func RunHostGit(ctx context.Context, socketPath string, request HostGitRequest) (HostGitResult, error) {
	socketPath = strings.TrimSpace(socketPath)
	if socketPath == "" || !filepath.IsAbs(socketPath) {
		return HostGitResult{}, errors.New("host Git bridge socket must be an absolute path")
	}
	conn, err := (&net.Dialer{}).DialContext(ctx, "unix", socketPath)
	if err != nil {
		return HostGitResult{}, fmt.Errorf("connect host Git bridge: %w", err)
	}
	defer conn.Close()
	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline)
	}
	if err := json.NewEncoder(conn).Encode(request); err != nil {
		return HostGitResult{}, fmt.Errorf("send host Git request: %w", err)
	}
	var result HostGitResult
	if err := json.NewDecoder(conn).Decode(&result); err != nil {
		return HostGitResult{}, fmt.Errorf("read host Git response: %w", err)
	}
	if result.Error != "" {
		return result, errors.New(result.Error)
	}
	return result, nil
}
