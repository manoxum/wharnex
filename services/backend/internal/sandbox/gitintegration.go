package sandbox

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
	"kernl.local/harness/backend/internal/hostrepo"
	"kernl.local/harness/backend/internal/sandbox/repositoryhistory"
)

// MergeConflictError reports a real Git merge conflict encountered while
// integrating a verified sandbox branch into the host. The host is always
// left exactly as it was before the merge attempt was made: the caller
// aborts the merge before returning this error. HostSHA/Branch/MergeBaseSHA
// carry enough for the caller to build a BASE/CURRENT/RESULT conflict
// capsule via repositoryhistory.ReadFileAtRef without any further merge attempt.
type MergeConflictError struct {
	Paths        []string
	Branch       string
	HostSHA      string
	MergeBaseSHA string
}

func (e *MergeConflictError) Error() string {
	return fmt.Sprintf("merge conflict on %s", strings.Join(e.Paths, ", "))
}

func runGit(ctx context.Context, dir string, args ...string) (string, error) {
	return gitops.Combined(ctx, dir, args...)
}

// CommitVerifiedPatch commits the sandbox workspace's currently-applied,
// verified working-tree changes onto a new branch. The sandbox workspace is
// already a real local clone of the host's own repository history (see
// workspacecopy.CloneBaseline), so this commit retains the real ancestry. message is used verbatim: sanitizing
// planner-supplied text and adding Request-Id/Plan-Id trailers is the
// caller's responsibility (internal/app knows those identifiers; this
// package deliberately does not).
//
// paths MUST be exactly the plan's own declared write set (the same
// actualPatchFiles(plan) list the caller uses everywhere else), never "add
// everything". workspacecopy.Copy overlays the host's real current on-disk content
// (including any of the operator's own unrelated uncommitted edits) onto the
// sandbox's working tree so it matches the content-hash baseline the plan was
// verified against — but that overlay is not part of the sandbox's cloned
// git history. A wildcard `git add -A` here would silently fold the
// operator's unrelated dirty files into this "verified patch" commit,
// alongside whatever the host's own pre-merge dirty-tree snapshot
// (snapshotUncommittedHostState) commits separately for the exact same
// paths — producing a spurious merge conflict on files the plan never
// touched.
func CommitVerifiedPatch(ctx context.Context, workspacePath, branch, message string, paths []string, identities ...hostrepo.CommitIdentity) (commitSHA string, err error) {
	// This function is called only after the candidate patch and every declared
	// verification gate have succeeded against this exact workspace. Therefore
	// an empty staged diff is a valid idempotent outcome (for example, a focused
	// conflict resolution whose bytes are already present after replay), not
	// evidence that verification failed. Allow the empty commit up front instead
	// of first relying on Git's human-readable, locale-dependent no-op message.
	return commitVerifiedPatch(ctx, workspacePath, branch, message, paths, true, identityOrDefault(identities))
}

// CommitVerifiedPatchAllowEmpty is retained as the explicit compatibility
// entry point for legacy callers. Verified commits are idempotent by default,
// so both entry points now share the same traceable empty-commit behavior.
func CommitVerifiedPatchAllowEmpty(ctx context.Context, workspacePath, branch, message string, paths []string, identities ...hostrepo.CommitIdentity) (commitSHA string, err error) {
	return commitVerifiedPatch(ctx, workspacePath, branch, message, paths, true, identityOrDefault(identities))
}

func commitVerifiedPatch(ctx context.Context, workspacePath, branch, message string, paths []string, allowEmpty bool, identity hostrepo.CommitIdentity) (commitSHA string, err error) {
	if strings.TrimSpace(branch) == "" {
		return "", errors.New("branch name is required")
	}
	if strings.TrimSpace(message) == "" {
		return "", errors.New("commit message is required")
	}
	if len(paths) == 0 {
		return "", errors.New("at least one changed path is required")
	}
	if output, err := runGit(ctx, workspacePath, "checkout", "-b", branch); err != nil {
		return "", fmt.Errorf("create integration branch %s: %s", branch, output)
	}
	addArgs := append([]string{"add", "--"}, paths...)
	if output, err := runGit(ctx, workspacePath, addArgs...); err != nil {
		return "", fmt.Errorf("stage verified changes: %s", output)
	}
	return commitStagedVerifiedPatch(ctx, workspacePath, message, allowEmpty, identity)
}

// commitStagedVerifiedPatch records an already-staged, already-verified patch.
//
// It is the single implementation of this step for every candidate, whether
// its branch was just created here or was already rooted at the request base
// by requestsnapshot.CheckoutRequestBase (see CommitBaseRootedPatch). Carrying two copies is
// what let a fix applied to one of them leave the other — the base-rooted
// path, which is the normal path for every new request — still failing.
func commitStagedVerifiedPatch(ctx context.Context, workspacePath, message string, allowEmpty bool, identities ...hostrepo.CommitIdentity) (string, error) {
	identity := identityOrDefault(identities)
	commitArgs := []string{
		"-c", "user.name=" + identity.Name,
		"-c", "user.email=" + identity.Email,
		"-c", "commit.gpgSign=false",
		"commit", "-q",
	}
	if allowEmpty {
		commitArgs = append(commitArgs, "--allow-empty")
	}
	commitArgs = append(commitArgs, "-m", message)
	output, commitErr := runGit(ctx, workspacePath, commitArgs...)
	if commitErr != nil && !allowEmpty && isNothingToCommitOutput(output) {
		// A base-rooted replay can legitimately stage bytes already present on
		// its request base. Record that verified candidate as an empty commit
		// instead of discarding it because Git reported a benign no-op.
		output, commitErr = runGit(ctx, workspacePath, append(commitArgs, "--allow-empty")...)
	}
	if commitErr != nil {
		return "", fmt.Errorf("commit verified changes: %s", output)
	}
	sha, err := repositoryhistory.CurrentHeadSHA(ctx, workspacePath)
	if err != nil {
		return "", fmt.Errorf("resolve integration commit: %w", err)
	}
	return sha, nil
}

func isNothingToCommitOutput(output string) bool {
	return strings.Contains(output, "nothing to commit") || strings.Contains(output, "no changes added to commit")
}

func identityOrDefault(identities []hostrepo.CommitIdentity) hostrepo.CommitIdentity {
	if len(identities) > 0 {
		return identities[0].Normalized()
	}
	return hostrepo.DefaultCommitIdentity()
}

// PushBranchToHost transfers commits from a sandbox clone's branch into the
// host's own .git as a new branch ref, via a local (no-network) git push:
// the destination is always an absolute filesystem path, never a URL, and
// nothing here ever touches any remote the operator configured.
func PushBranchToHost(ctx context.Context, sandboxPath, hostPath, branch string) error {
	if output, err := runGit(ctx, sandboxPath, "push", "--no-verify", "--", hostPath, branch+":refs/heads/"+branch); err != nil {
		return fmt.Errorf("push integration branch to host: %s", output)
	}
	return nil
}

// hostSnapshotMessage labels the commit that preserves an operator's
// uncommitted host work before an integration merges on top of it.
const hostSnapshotMessage = "Wharnex host snapshot before integration"

// FetchBranchFromHost pulls one branch from the host's own .git directly
// into repoPath as a plain local branch of the same name (not a
// remote-tracking ref) — a local (no-network) git fetch by absolute path,
// independent of whatever remotes repoPath has configured.
//
// The workspacecopy domain mirrors the project's remotes and removes transient
// clone origins. Fetching by local path avoids depending on those tracking refs.
func FetchBranchFromHost(ctx context.Context, repoPath, hostPath, branch string) error {
	if output, err := runGit(ctx, repoPath, "fetch", "-q", "--no-tags", "--", hostPath, branch+":"+branch); err != nil {
		return fmt.Errorf("fetch branch %s from host: %s", branch, output)
	}
	return nil
}

// DeleteHostBranch removes an integration branch from the host repo once it
// has been successfully merged — the merge commit itself remains in the
// host's log regardless; only the now-redundant branch ref is removed.
func DeleteHostBranch(ctx context.Context, hostPath, branch string) error {
	if output, err := runGit(ctx, hostPath, "branch", "-D", branch); err != nil {
		return fmt.Errorf("delete integration branch %s: %s", branch, output)
	}
	return nil
}

// CommitBaseRootedPatch commits an applied, verified patch on a branch that is
// already rooted at the request's own base (CheckoutRequestBase created it),
// so the resulting commit's parent is the base rather than the host's newer
// tip. That parentage is what makes the later host merge a real three-way
// merge with a meaningful merge-base instead of a same-tip fast-forward.
//
// paths is the plan's own declared write set, for the same reason
// CommitVerifiedPatch documents: a wildcard add would fold unrelated content
// into a commit presented as one verified change.
func CommitBaseRootedPatch(ctx context.Context, workspacePath, message string, paths []string) (commitSHA string, err error) {
	if strings.TrimSpace(message) == "" {
		return "", errors.New("commit message is required")
	}
	if len(paths) == 0 {
		return "", errors.New("at least one changed path is required")
	}
	addArgs := append([]string{"add", "--"}, paths...)
	if output, err := runGit(ctx, workspacePath, addArgs...); err != nil {
		return "", fmt.Errorf("stage verified changes: %s", output)
	}
	return commitStagedVerifiedPatch(ctx, workspacePath, message, false)
}
