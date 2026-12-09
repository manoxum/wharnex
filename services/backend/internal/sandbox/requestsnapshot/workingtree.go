package requestsnapshot

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"kernl.local/harness/backend/internal/hostrepo"
	"kernl.local/harness/backend/internal/sandbox/repositoryhistory"
)

// CaptureWorkingTreeCommit records a repository's current working tree as a
// real commit object parented on its HEAD, without touching that repository's
// index, HEAD, branch or working tree. Staging happens in a private temporary
// index, so an operator's in-progress work — including a half-staged change —
// is completely unaffected.
//
// The commit is returned unreferenced. Callers that need it to survive beyond
// the immediate operation must anchor it under a ref themselves
// (CaptureRequestBase does); callers using it for a read-only comparison can
// use it directly.
func CaptureWorkingTreeCommit(ctx context.Context, repoPath, message string) (commitSHA string, err error) {
	return captureWorkingTreeCommit(ctx, repoPath, message, nil)
}

func captureWorkingTreeCommit(ctx context.Context, repoPath, message string, excludedPaths []string) (commitSHA string, err error) {
	head, err := repositoryhistory.CurrentHeadSHA(ctx, repoPath)
	if err != nil {
		// A repository with no commit yet has no tree to parent onto; the
		// caller degrades rather than failing the operation outright.
		return "", err
	}
	topology, err := hostrepo.Inspect(ctx, repoPath)
	if err != nil {
		return "", err
	}
	state, err := hostrepo.Working(ctx, repoPath)
	if err != nil {
		return "", err
	}
	// The temporary index goes in the repository's REAL Git directory, which
	// is not always <repoPath>/.git: a linked worktree (git worktree add) and
	// a project root that is itself a submodule both use a `.git` FILE. Writing
	// through that path failed with "not a directory", and because both callers
	// treat capture as best effort, the failure was silent — it disabled
	// request-base rooting and the merge preflight outright on exactly the
	// repository shapes that need them most.
	indexPath, err := os.CreateTemp(topology.GitDir, "wharnex-tmp-index-*")
	if err != nil {
		return "", fmt.Errorf("create temporary index: %w", err)
	}
	indexName := indexPath.Name()
	_ = indexPath.Close()
	// git refuses to read an existing zero-length index file, so the reserved
	// name is released and only used as a path from here on.
	_ = os.Remove(indexName)
	defer func() { _ = os.Remove(indexName) }()

	env := append(os.Environ(), "GIT_TERMINAL_PROMPT=0", "GIT_INDEX_FILE="+indexName)
	runIsolated := func(args ...string) (string, error) {
		cmd := exec.CommandContext(ctx, "git", append([]string{"-C", repoPath}, args...)...)
		cmd.Env = env
		output, runErr := cmd.CombinedOutput()
		return strings.TrimSpace(string(output)), runErr
	}
	if output, err := runIsolated("read-tree", head); err != nil {
		return "", fmt.Errorf("seed temporary index: %s", output)
	}
	// Embedded repositories are excluded for the same reason the pre-merge
	// snapshot excludes them: `git add -A` records one as a gitlink, so the
	// base tree would claim a submodule where the model was shown files, and
	// a sandbox checked out at that base would find the directory empty.
	stageArgs := hostrepo.StageArgs(state.EmbeddedRepositories)
	for _, path := range excludedPaths {
		path = filepath.ToSlash(filepath.Clean(strings.TrimSpace(path)))
		if path != "." && path != "" {
			stageArgs = append(stageArgs, ":(exclude)"+path)
		}
	}
	if output, err := runIsolated(stageArgs...); err != nil {
		return "", fmt.Errorf("stage working tree: %s", output)
	}
	tree, err := runIsolated("write-tree")
	if err != nil {
		return "", fmt.Errorf("write tree: %s", tree)
	}
	commit, err := runIsolated(
		"-c", "user.name="+SyntheticAuthorName,
		"-c", "user.email="+SyntheticAuthorEmail,
		"-c", "commit.gpgSign=false",
		"commit-tree", tree, "-p", head, "-m", message,
	)
	if err != nil {
		return "", fmt.Errorf("record working tree commit: %s", commit)
	}
	return commit, nil
}
