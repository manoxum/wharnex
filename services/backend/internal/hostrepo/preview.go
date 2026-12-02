package hostrepo

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"strings"
)

// ResolveRef returns the commit SHA behind a trusted Git ref. A missing ref is
// reported as exists=false so callers can distinguish a new remote branch from
// a broken comparison.
func ResolveRef(ctx context.Context, root, ref string) (sha string, exists bool, err error) {
	ref = strings.TrimSpace(ref)
	if ref == "" || strings.HasPrefix(ref, "-") {
		return "", false, fmt.Errorf("invalid git ref %q", ref)
	}
	output, runErr := run(ctx, root, "rev-parse", "--verify", ref+"^{commit}")
	if runErr != nil {
		return "", false, nil
	}
	return strings.TrimSpace(output), true, nil
}

// DiffFromEmpty compares a commit tree to Git's empty tree. It is used when a
// push will create a remote branch that does not exist yet.
func DiffFromEmpty(ctx context.Context, root, toRef string, limitBytes int) (diff string, truncated bool, err error) {
	toRef = strings.TrimSpace(toRef)
	if toRef == "" || strings.HasPrefix(toRef, "-") {
		return "", false, fmt.Errorf("invalid git ref %q", toRef)
	}
	emptyTree, err := emptyTreeSHA(ctx, root)
	if err != nil {
		return "", false, err
	}
	return DiffBetween(ctx, root, emptyTree, toRef, limitBytes)
}

func emptyTreeSHA(ctx context.Context, root string) (string, error) {
	if _, err := exec.LookPath("git"); err != nil {
		return "", ErrGitUnavailable
	}
	cmd := exec.CommandContext(ctx, "git", "-C", root, "hash-object", "-t", "tree", "--stdin")
	cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
	cmd.Stdin = strings.NewReader("")
	output, err := cmd.Output()
	if err != nil {
		return "", fmt.Errorf("resolve empty git tree: %w", err)
	}
	sha := strings.TrimSpace(string(output))
	if sha == "" {
		return "", fmt.Errorf("resolve empty git tree: empty result")
	}
	return sha, nil
}

// DiffBetween compares exact refs without executing repository-configured diff helpers.
func DiffBetween(ctx context.Context, root, fromSHA, toSHA string, limitBytes int) (diff string, truncated bool, err error) {
	fromSHA, toSHA = strings.TrimSpace(fromSHA), strings.TrimSpace(toSHA)
	if fromSHA == "" || toSHA == "" {
		return "", false, nil
	}
	output, err := runRaw(ctx, root, "diff", "--no-color", "--no-ext-diff", "--no-textconv", fromSHA, toSHA, "--")
	if err != nil {
		return "", false, fmt.Errorf("diff %s..%s failed", fromSHA, toSHA)
	}
	if limitBytes > 0 && len(output) > limitBytes {
		return output[:limitBytes], true, nil
	}
	return output, false, nil
}

func WorktreeDiff(ctx context.Context, root string, paths []string, limitBytes int) (diff string, truncated bool, err error) {
	args := []string{"diff", "--no-color", "--no-ext-diff", "--no-textconv", "HEAD"}
	if len(paths) > 0 {
		args = append(args, "--")
		args = append(args, paths...)
	}
	output, err := runRaw(ctx, root, args...)
	if err != nil {
		return "", false, fmt.Errorf("read worktree diff failed")
	}
	untrackedArgs := []string{"ls-files", "--others", "--exclude-standard", "-z"}
	if len(paths) > 0 {
		untrackedArgs = append(untrackedArgs, "--")
		untrackedArgs = append(untrackedArgs, paths...)
	}
	untracked, listErr := runRaw(ctx, root, untrackedArgs...)
	if listErr != nil {
		return "", false, fmt.Errorf("read untracked worktree paths failed")
	}
	for _, path := range strings.Split(untracked, "\x00") {
		if path == "" {
			continue
		}
		piece, pieceErr := runRaw(ctx, root, "diff", "--no-index", "--no-color", "--no-ext-diff", "--no-textconv", "--", "/dev/null", path)
		// git diff --no-index returns exit 1 when it successfully found a
		// difference. cmd.Output still returns the patch in that case.
		if pieceErr != nil && piece == "" {
			return "", false, fmt.Errorf("read untracked diff for %s failed", path)
		}
		output += piece
	}
	if limitBytes > 0 && len(output) > limitBytes {
		return output[:limitBytes], true, nil
	}
	return output, false, nil
}
