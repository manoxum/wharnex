package repositoryhistory

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

// CommitDiff returns a verified integration commit's own change as a raw
// unified diff, taken against its first parent.
//
// It exists for the one case the Git-native integration path cannot use a
// merge: a verification sandbox rebuilt from an immutable archived request
// base has a synthetic root commit and therefore shares NO ancestry with the
// host. Fetching a pending candidate's branch into such a workspace and
// merging it fails with "refusing to merge unrelated histories" — a real
// production failure that stranded a session in an unrecoverable repair loop.
// Replaying that candidate as its own diff reproduces the same content
// without requiring a common ancestor.
//
// A root commit (no parent) is diffed against the empty tree, so a repository
// whose only commit is the candidate still replays correctly.
func CommitDiff(ctx context.Context, repoPath, commitSHA string) (string, error) {
	return CommitDiffPaths(ctx, repoPath, commitSHA, nil)
}

// CommitDiffPaths is CommitDiff restricted to an exact allowlist of project
// paths. It is used when a focused conflict bundle supersedes only the
// colliding portion of an earlier Git-native candidate: all other verified
// files remain part of the cumulative candidate, but the conflicting files
// must not be replayed a second time underneath their replacement.
func CommitDiffPaths(ctx context.Context, repoPath, commitSHA string, paths []string) (string, error) {
	commitSHA = strings.TrimSpace(commitSHA)
	if commitSHA == "" {
		return "", errors.New("commit sha is required")
	}
	args := []string{"-C", repoPath, "show", "--format=", "--no-color", "--patch", "--first-parent", commitSHA}
	if len(paths) > 0 {
		args = append(args, "--")
		for _, path := range paths {
			clean := filepath.ToSlash(filepath.Clean(strings.TrimSpace(path)))
			if clean == "." || clean != strings.TrimSpace(path) || filepath.IsAbs(path) || strings.HasPrefix(clean, "../") || strings.Contains(path, "\\") {
				return "", fmt.Errorf("invalid commit diff path %q", path)
			}
			args = append(args, clean)
		}
	}
	cmd := exec.CommandContext(ctx, "git", args...)
	cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
	output, err := cmd.Output()
	if err != nil {
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			return "", fmt.Errorf("read commit %s as diff: %s", commitSHA, strings.TrimSpace(string(exitErr.Stderr)))
		}
		return "", fmt.Errorf("read commit %s as diff: %w", commitSHA, err)
	}
	return string(output), nil
}
