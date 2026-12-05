// Package hostactions dispatches named project operations without generic argv.
package hostactions

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
	"kernl.local/harness/backend/internal/projectgit"
	"kernl.local/harness/backend/internal/projectlaunch/identity"
)

func Dispatch(ctx context.Context, request gitops.HostRequest) (gitops.HostResult, bool) {
	if !strings.HasPrefix(request.Operation, "project_") {
		return gitops.HostResult{}, false
	}
	invalid := request.Branch != "" || request.CommitSHA != "" || request.Tag != "" || request.Title != "" || request.Body != "" || request.SetUpstream || len(request.Root) > 4096 || len(request.Remote) > 4096 || len(request.Directory) > 255 || len(request.AccountHost) > 255 || len(request.AccountLogin) > 100
	if invalid {
		return result(nil, errors.New("invalid host project request")), true
	}
	account := identity.Account{Host: request.AccountHost, Login: request.AccountLogin}
	switch request.Operation {
	case "project_accounts":
		if request.Root != "" || request.Remote != "" || request.Directory != "" || request.AccountHost != "" || request.AccountLogin != "" || request.Page != 0 {
			return result(nil, errors.New("invalid account discovery request")), true
		}
		catalog, err := identity.Accounts(ctx)
		return result(catalog, err), true
	case "project_repositories":
		if request.Root != "" || request.Remote != "" || request.Directory != "" {
			return result(nil, errors.New("invalid repository discovery request")), true
		}
		repositories, err := identity.Repositories(ctx, account, request.Page)
		return result(repositories, err), true
	case "project_clone":
		if request.Page != 0 {
			return result(nil, errors.New("invalid clone request")), true
		}
		root, err := projectgit.CloneWithLocalIdentity(ctx, request.Remote, request.Root, request.Directory, account)
		return result(root, err), true
	default:
		return result(nil, errors.New("unsupported host project operation")), true
	}
}
func result(value any, err error) gitops.HostResult {
	if err != nil {
		return gitops.HostResult{ExitCode: -1, Error: err.Error()}
	}
	data, err := json.Marshal(value)
	if err != nil {
		return gitops.HostResult{ExitCode: -1, Error: "could not encode host project result"}
	}
	return gitops.HostResult{Output: string(data)}
}
