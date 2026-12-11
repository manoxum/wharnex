package repositoryhistory

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
)

// CurrentHeadSHA returns the commit SHA a repository's HEAD currently
// resolves to. Used to capture the host's pre-merge position so a failed
// post-merge verification can be reverted precisely.
func CurrentHeadSHA(ctx context.Context, repoPath string) (string, error) {
	output, err := gitops.Combined(ctx, repoPath, "rev-parse", "HEAD")
	if err != nil {
		return "", fmt.Errorf("resolve HEAD: %s", output)
	}
	return output, nil
}

// ReadFileAtRef returns a path's content as of a specific commit/ref,
// without touching the working tree. Used to build a BASE/CURRENT/RESULT
// conflict capsule from a *MergeConflictError's HostSHA/MergeBaseSHA/Branch
// — no working tree ever needs to be checked out to gather this.
func ReadFileAtRef(ctx context.Context, repoPath, ref, path string) (content string, exists bool, err error) {
	cmd := exec.CommandContext(ctx, "git", "-C", repoPath, "show", ref+":"+path)
	cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
	output, err := cmd.Output()
	if err != nil {
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			// git show exits non-zero both for "path does not exist at ref"
			// and for a corrupt ref; the former is routine (create/delete
			// side of a conflict) and must not surface as an error.
			return "", false, nil
		}
		return "", false, fmt.Errorf("read %s at %s: %w", path, ref, err)
	}
	return string(output), true, nil
}

// CommitIsAncestorOfHead reports whether a commit is already contained in the
// repository's current HEAD.
//
// This is what makes Apply idempotent. A candidate whose integration commit is
// already an ancestor of HEAD has nothing left to integrate: merging it again
// is a no-op at best, and at worst — for a self-evolution candidate — it
// re-runs a full host rebuild for work the host already carries. A real chat
// stalled exactly there: its merge had succeeded, the rebuild that follows was
// OOM-killed, and the candidate stayed pending forever, so every later Apply
// would have repeated the same expensive no-op.
func CommitIsAncestorOfHead(ctx context.Context, repoPath, commitSHA string) bool {
	commitSHA = strings.TrimSpace(commitSHA)
	if commitSHA == "" || !HasCommit(ctx, repoPath, commitSHA) {
		return false
	}
	_, err := gitops.Combined(ctx, repoPath, "merge-base", "--is-ancestor", commitSHA, "HEAD")
	return err == nil
}

// ResolveRef returns the commit a ref currently points at.
//
// A conflict record outlives the branch that produced it — a superseded
// candidate's integration branch is deleted on retirement — so a path's RESULT
// version must be remembered as a commit, never as a branch name that will
// stop resolving.
func ResolveRef(ctx context.Context, repoPath, ref string) (string, error) {
	ref = strings.TrimSpace(ref)
	if ref == "" {
		return "", errors.New("a ref is required")
	}
	output, err := gitops.Combined(ctx, repoPath, "rev-parse", "--verify", "-q", ref+"^{commit}")
	if err != nil {
		return "", fmt.Errorf("resolve ref %s: %s", ref, output)
	}
	return output, nil
}

// HasCommit reports whether repoPath's object database contains commitSHA.
// Used to decide whether a pending candidate can be replayed from the host's
// own history at all before attempting either integration strategy.
func HasCommit(ctx context.Context, repoPath, commitSHA string) bool {
	if strings.TrimSpace(commitSHA) == "" {
		return false
	}
	_, err := gitops.Combined(ctx, repoPath, "cat-file", "-e", commitSHA+"^{commit}")
	return err == nil
}
