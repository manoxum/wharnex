package exportmeta

import (
	"os/exec"
	"strings"
	"time"
)

type gitStatus struct {
	text string
	err  error
}

func captureGit(root string) GitMetadata {
	if _, err := exec.LookPath("git"); err != nil {
		return GitMetadata{Error: "git executable not found"}
	}
	meta := GitMetadata{Available: true}
	output, err := runGit(root, "rev-parse", "--is-inside-work-tree", "--show-toplevel")
	inside, top, found := strings.Cut(output, "\n")
	if err != nil || !found || inside != "true" || top == "" {
		return meta
	}
	meta.Repository = true
	meta.RepositoryRoot = top

	// The untracked-file scan can be slow. Gather independent Git metadata
	// while status runs, without allowing status to update the Git index.
	statusResult := make(chan gitStatus, 1)
	go func() {
		text, err := runGit(root, "--no-optional-locks", "status", "--short", "--branch", "--untracked-files=all")
		statusResult <- gitStatus{text, err}
	}()
	meta.Branch = gitValue(root, "(detached HEAD)", "symbolic-ref", "--quiet", "--short", "HEAD")
	meta.Head = gitValue(root, "(unborn)", "rev-parse", "--verify", "--quiet", "HEAD")
	worktrees, worktreeErr := runGit(root, "worktree", "list", "--porcelain")
	status := <-statusResult
	meta.Status = status.text
	meta.Worktrees = worktrees
	var warnings []string
	if status.err != nil {
		warnings = append(warnings, "git status: "+status.err.Error())
	}
	if worktreeErr != nil {
		warnings = append(warnings, "git worktree list: "+worktreeErr.Error())
	}
	meta.Error = strings.Join(warnings, "; ")
	return meta
}

func gitValue(root, fallback string, args ...string) string {
	value, err := runGit(root, args...)
	if err != nil || value == "" {
		return fallback
	}
	return value
}

func runGit(root string, args ...string) (string, error) {
	argv := append([]string{"-c", "core.quotepath=false", "-C", root}, args...)
	return runCommand(root, 5*time.Second, "git", argv...)
}
