package repositorytree

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"kernl.local/harness/backend/internal/hostrepo"
)

// CheckPatchBaseline prevents staging preexisting changes together with a
// patch. The parent request base cannot store the submodule's uncommitted bytes.
func CheckPatchBaseline(ctx context.Context, workspace string, paths []string) error {
	if len(paths) == 0 {
		return nil
	}
	if _, err := os.Lstat(filepath.Join(workspace, ".git")); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return err
	}
	repositories, err := Discover(ctx, workspace)
	if err != nil {
		return err
	}
	working := make(map[string]hostrepo.WorkingState)
	var overlapping []string
	for _, path := range NormalizePaths(paths) {
		owner := ForPath(repositories, path)
		if owner.Path == "." || owner.Path == path {
			continue
		}
		state, ok := working[owner.Path]
		if !ok {
			state, err = hostrepo.Working(ctx, filepath.Join(workspace, filepath.FromSlash(owner.Path)))
			if err != nil {
				return fmt.Errorf("inspect Protected copy of submodule %s: %w", owner.Path, err)
			}
			working[owner.Path] = state
		}
		if overlapsUncommittedPath(state, strings.TrimPrefix(path, owner.Path+"/")) {
			overlapping = append(overlapping, path)
		}
	}
	if len(overlapping) == 0 {
		return nil
	}
	return &hostrepo.BlockedError{
		Reason: hostrepo.BlockedDirtySubmoduleGitlink,
		Detail: "the patch would include preexisting uncommitted submodule content in the candidate",
		Paths:  overlapping,
		Remedy: "preserve the local edits inside the affected submodules, then retry execution with a compatible baseline",
	}
}

func overlapsUncommittedPath(state hostrepo.WorkingState, path string) bool {
	for dirty := range state.Statuses {
		if pathsOverlap(path, dirty) {
			return true
		}
	}
	for _, embedded := range state.EmbeddedRepositories {
		if pathsOverlap(path, embedded) {
			return true
		}
	}
	return false
}

func pathsOverlap(left, right string) bool {
	return left == right || strings.HasPrefix(left, right+"/") || strings.HasPrefix(right, left+"/")
}
