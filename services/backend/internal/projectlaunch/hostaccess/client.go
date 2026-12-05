// Package hostaccess keeps user-account operations in the host credential process.
package hostaccess

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"os"
	"path/filepath"
	"strings"
	"time"

	"kernl.local/harness/backend/internal/gitops"
	"kernl.local/harness/backend/internal/projectlaunch/identity"
)

func Available() bool {
	path := os.Getenv("HARNESS_HOST_GIT_SOCKET")
	info, err := os.Stat(path)
	return filepath.IsAbs(path) && err == nil && info.Mode()&os.ModeSocket != 0
}
func Accounts(ctx context.Context) (identity.Catalog, error) {
	if !Available() {
		return identity.Accounts(ctx)
	}
	var result identity.Catalog
	err := request(ctx, gitops.HostRequest{Operation: "project_accounts"}, &result)
	return result, err
}
func Repositories(ctx context.Context, account identity.Account, page int) ([]identity.Repository, error) {
	if !Available() {
		return identity.Repositories(ctx, account, page)
	}
	var result []identity.Repository
	err := request(ctx, gitops.HostRequest{Operation: "project_repositories", AccountHost: account.Host, AccountLogin: account.Login, Page: page}, &result)
	return result, err
}
func Clone(ctx context.Context, source, parent, directory string, account identity.Account) (string, error) {
	var root string
	err := request(ctx, gitops.HostRequest{Operation: "project_clone", Root: parent, Remote: source, Directory: directory, AccountHost: account.Host, AccountLogin: account.Login}, &root)
	return root, err
}
func request(parent context.Context, input gitops.HostRequest, value any) error {
	timeout := 30 * time.Second
	if input.Operation == "project_clone" {
		timeout = 5 * time.Minute
	}
	ctx, cancel := context.WithTimeout(parent, timeout)
	defer cancel()
	conn, err := (&net.Dialer{}).DialContext(ctx, "unix", os.Getenv("HARNESS_HOST_GIT_SOCKET"))
	if err != nil {
		return errors.New("the host Git connection is unavailable")
	}
	defer conn.Close()
	deadline, _ := ctx.Deadline()
	_ = conn.SetDeadline(deadline)
	stop := context.AfterFunc(ctx, func() { _ = conn.Close() })
	defer stop()
	if json.NewEncoder(conn).Encode(input) != nil {
		return errors.New("could not send host Git request")
	}
	var result gitops.HostResult
	if json.NewDecoder(io.LimitReader(conn, 2<<20)).Decode(&result) != nil {
		return errors.New("could not read host Git response")
	}
	if result.Error != "" || result.ExitCode != 0 {
		if result.Error != "" {
			return errors.New(result.Error)
		}
		return errors.New("host Git operation failed")
	}
	if json.Unmarshal([]byte(result.Output), value) != nil {
		return errors.New("invalid host Git response")
	}
	return nil
}

// ReservedFields prevents new project fields from extending older Git operations.
func ReservedFields(request gitops.HostRequest) bool {
	return strings.TrimSpace(request.AccountHost) != "" || strings.TrimSpace(request.AccountLogin) != "" || request.Directory != "" || request.Page != 0
}
