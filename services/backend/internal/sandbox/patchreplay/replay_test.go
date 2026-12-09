package patchreplay_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/sandbox/patchreplay"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
)

type mergeResult struct {
	tree string
	err  error
}

func (m mergeResult) MergeTree(context.Context, string, string, string, string, string) (string, error) {
	return m.tree, m.err
}

func TestReplayPreservesPatchNewlineAndMergerFallback(t *testing.T) {
	repositoryfixture.Require(t)
	host := repositoryfixture.New(t, "file.txt", "before\n")
	workspace := repositoryfixture.Clone(t, host)
	repositoryfixture.Write(t, host, "file.txt", "after\n")
	repositoryfixture.Git(t, host, "add", "file.txt")
	repositoryfixture.Git(t, host, "-c", "user.name=T", "-c", "user.email=t@example.invalid", "commit", "-qm", "candidate")
	commit := repositoryfixture.Git(t, host, "rev-parse", "HEAD")
	tree := repositoryfixture.Git(t, host, "rev-parse", "HEAD^{tree}")
	ctx := context.Background()
	patch, err := patchreplay.Replay(ctx, mergeResult{tree: tree}, workspace, host, "whx/replay", commit)
	if err != nil || !strings.Contains(patch, "+after\n") || !strings.HasSuffix(patch, "\n") {
		t.Fatalf("patch bytes were not preserved: %q %v", patch, err)
	}
	_, err = patchreplay.Replay(ctx, mergeResult{err: patchreplay.ErrUnavailable}, workspace, host, "whx/replay", commit)
	if !errors.Is(err, patchreplay.ErrUnavailable) {
		t.Fatalf("unsupported merger identity lost: %v", err)
	}
}
