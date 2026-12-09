package gitremote

import (
	"context"
	"errors"
	"os"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
	"kernl.local/harness/backend/internal/hostrepo"
)

// Client composes ordinary local Git with the host transport port.
// Its zero value supports local Git and refuses host-only operations.
type Client struct{ transport Transport }

func New(transport Transport) Client { return Client{transport: transport} }

func (c Client) Push(ctx context.Context, root, remote, branch string, setUpstream bool) (hostrepo.PushResult, error) {
	socket := strings.TrimSpace(os.Getenv("HARNESS_HOST_GIT_SOCKET"))
	if socket == "" {
		return hostrepo.Push(ctx, root, remote, branch, setUpstream)
	}
	result, err := c.runHostGit(ctx, socket, gitops.HostRequest{
		Operation: "push", Root: root, Remote: remote, Branch: branch, SetUpstream: setUpstream,
	})
	if err != nil {
		return hostrepo.PushResult{}, err
	}
	return hostrepo.InterpretPushResult(remote, branch, result.Output, result.ExitCode == 0), nil
}

func (c Client) PushCommit(ctx context.Context, root, remote, branch, sha string) (hostrepo.PushResult, error) {
	socket := strings.TrimSpace(os.Getenv("HARNESS_HOST_GIT_SOCKET"))
	if socket == "" {
		return hostrepo.PushCommit(ctx, root, remote, branch, sha)
	}
	result, err := c.runHostGit(ctx, socket, gitops.HostRequest{
		Operation: "push_commit", Root: root, Remote: remote, Branch: branch, CommitSHA: sha,
	})
	if err != nil {
		return hostrepo.PushResult{}, err
	}
	return hostrepo.InterpretPushResult(remote, branch, result.Output, result.ExitCode == 0), nil
}

func (c Client) Fetch(ctx context.Context, root, remote string) error {
	socket := strings.TrimSpace(os.Getenv("HARNESS_HOST_GIT_SOCKET"))
	if socket == "" {
		return hostrepo.Fetch(ctx, root, remote)
	}
	result, err := c.runHostGit(ctx, socket, gitops.HostRequest{Operation: "fetch", Root: root, Remote: remote})
	if err != nil {
		return err
	}
	if result.ExitCode != 0 {
		detail := strings.TrimSpace(hostrepo.RedactRemoteURL(result.Output))
		if detail == "" {
			detail = "git exited without diagnostic output"
		}
		return errors.New("fetch " + remote + ": " + detail)
	}
	return nil
}

func (c Client) DeleteBranch(ctx context.Context, root, remote, branch string) (hostrepo.PushResult, error) {
	socket := strings.TrimSpace(os.Getenv("HARNESS_HOST_GIT_SOCKET"))
	if socket == "" {
		return hostrepo.DeleteRemoteBranch(ctx, root, remote, branch)
	}
	result, err := c.runHostGit(ctx, socket, gitops.HostRequest{Operation: "delete_branch", Root: root, Remote: remote, Branch: branch})
	if err != nil {
		return hostrepo.PushResult{}, err
	}
	return hostrepo.InterpretPushResult(remote, branch, result.Output, result.ExitCode == 0), nil
}

func (c Client) PushTag(ctx context.Context, root, remote, tag string) (hostrepo.PushResult, error) {
	socket := strings.TrimSpace(os.Getenv("HARNESS_HOST_GIT_SOCKET"))
	if socket == "" {
		return hostrepo.PushTag(ctx, root, remote, tag)
	}
	result, err := c.runHostGit(ctx, socket, gitops.HostRequest{Operation: "push_tag", Root: root, Remote: remote, Tag: tag})
	if err != nil {
		return hostrepo.PushResult{}, err
	}
	return hostrepo.InterpretPushResult(remote, tag, result.Output, result.ExitCode == 0), nil
}

func (c Client) CreateGitHubRelease(ctx context.Context, root, remote, tag, title, body string) (string, error) {
	request := gitops.HostRequest{Operation: "github_release", Root: root, Remote: remote, Tag: tag, Title: title, Body: body}
	socket := strings.TrimSpace(os.Getenv("HARNESS_HOST_GIT_SOCKET"))
	if socket == "" {
		if c.transport == nil {
			return "", errors.New("host Git transport is not configured")
		}
		return c.transport.CreateRelease(ctx, request)
	}
	result, err := c.runHostGit(ctx, socket, request)
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(result.Output), nil
}

func (c Client) runHostGit(ctx context.Context, socket string, request gitops.HostRequest) (gitops.HostResult, error) {
	if c.transport == nil {
		return gitops.HostResult{}, errors.New("host Git transport is not configured")
	}
	return c.transport.Run(ctx, socket, request)
}
