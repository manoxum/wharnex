package requestsnapshot

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
)

// FetchRefFromHost copies one arbitrary ref from the host's own .git into
// repoPath under the same name, by absolute filesystem path and with no
// network involved. FetchBranchFromHost covers the refs/heads case; a request
// base lives outside refs/heads and a local clone does not carry it (clone
// negotiates refs/heads/* only), so a fresh verification sandbox must ask for
// it explicitly even though the object itself already arrived with the clone.
func FetchRefFromHost(ctx context.Context, repoPath, hostPath, ref string) error {
	if output, err := gitops.Combined(ctx, repoPath, "fetch", "-q", "--no-tags", "--", hostPath, ref+":"+ref); err != nil {
		return fmt.Errorf("fetch %s from host: %s", ref, output)
	}
	return nil
}

// CheckoutRequestBase repoints a verification sandbox's working tree at the
// exact tree a request was planned against and opens the integration branch
// there, so the plan's patch applies to the content the model actually read.
//
// git clean removes files that only exist because the sandbox was populated
// from the host's newer state; it deliberately runs without -x so lazily
// hydrated, gitignored dependency trees (node_modules, the private Go module
// cache) survive and do not have to be copied again.
func CheckoutRequestBase(ctx context.Context, workspacePath, branch, baseCommitSHA string) error {
	if strings.TrimSpace(branch) == "" {
		return errors.New("branch name is required")
	}
	if strings.TrimSpace(baseCommitSHA) == "" {
		return errors.New("base commit is required")
	}
	if output, err := gitops.Combined(ctx, workspacePath, "checkout", "-q", "--force", "-B", branch, baseCommitSHA); err != nil {
		return fmt.Errorf("check out request base %s: %s", baseCommitSHA, output)
	}
	if output, err := gitops.Combined(ctx, workspacePath, "clean", "-q", "-fd"); err != nil {
		return fmt.Errorf("clean sandbox worktree to request base: %s", output)
	}
	return nil
}
