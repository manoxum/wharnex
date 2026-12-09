package workspacecopy

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"kernl.local/harness/backend/internal/hostrepo"
	"kernl.local/harness/backend/internal/sandbox/contracts"
)

func Copy(source string) (contracts.Workspace, error) {
	return copyProjectWithSubmodules(source, map[string]bool{})
}

func copyProjectWithSubmodules(source string, ancestors map[string]bool) (contracts.Workspace, error) {
	root, err := filepath.Abs(source)
	if err != nil {
		return contracts.Workspace{}, err
	}
	root = filepath.Clean(root)
	if ancestors[root] {
		return contracts.Workspace{}, fmt.Errorf("recursive submodule cycle at %s", root)
	}
	lineage := make(map[string]bool, len(ancestors)+1)
	for path := range ancestors {
		lineage[path] = true
	}
	lineage[root] = true
	tmp, err := os.MkdirTemp("", "kernl-workspace-*")
	if err != nil {
		return contracts.Workspace{}, err
	}
	tracked, err := isGitRepositoryRoot(root)
	if err != nil {
		_ = os.RemoveAll(tmp)
		return contracts.Workspace{}, fmt.Errorf("inspect source git repository: %w", err)
	}
	if tracked {
		if err := CloneBaseline(root, tmp); err != nil {
			_ = os.RemoveAll(tmp)
			return contracts.Workspace{}, fmt.Errorf("clone sandbox git baseline: %w", err)
		}
		if err := clearSandboxWorkTree(tmp); err != nil {
			_ = os.RemoveAll(tmp)
			return contracts.Workspace{}, fmt.Errorf("clear sandbox worktree: %w", err)
		}
	}
	if err := copyEligibleProjectFiles(root, tmp, false, nil); err != nil {
		_ = os.RemoveAll(tmp)
		return contracts.Workspace{}, fmt.Errorf("copy project: %w", err)
	}
	if tracked {
		if err := copyInitializedSubmodules(root, tmp, lineage); err != nil {
			_ = os.RemoveAll(tmp)
			return contracts.Workspace{}, fmt.Errorf("copy project submodules: %w", err)
		}
	}
	if tracked {
		if err := configureSandboxGitRemotes(root, tmp); err != nil {
			_ = os.RemoveAll(tmp)
			return contracts.Workspace{}, fmt.Errorf("configure sandbox git remotes: %w", err)
		}
	} else if err := InitializeGit(tmp); err != nil {
		_ = os.RemoveAll(tmp)
		return contracts.Workspace{}, fmt.Errorf("initialize sandbox git baseline: %w", err)
	}
	return contracts.Workspace{Path: tmp, SourcePath: root}, nil
}

// copyInitializedSubmodules gives every initialized submodule in the isolated
// workspace its own cloned Git metadata and history. Copying only its files
// makes them invisible to the superproject index and is the reason verified
// submodule patches could not previously be committed.
func copyInitializedSubmodules(sourceRoot, targetRoot string, ancestors map[string]bool) error {
	topology, err := hostrepo.Inspect(context.Background(), sourceRoot)
	if err != nil {
		return err
	}
	for _, submodule := range topology.Submodules {
		if !submodule.Initialized {
			continue
		}
		source := filepath.Join(sourceRoot, filepath.FromSlash(submodule.Path))
		child, err := copyProjectWithSubmodules(source, ancestors)
		if err != nil {
			return fmt.Errorf("%s: %w", submodule.Path, err)
		}
		destination := filepath.Join(targetRoot, filepath.FromSlash(submodule.Path))
		if err := os.RemoveAll(destination); err != nil {
			_ = os.RemoveAll(child.Path)
			return err
		}
		if err := os.MkdirAll(filepath.Dir(destination), 0o755); err != nil {
			_ = os.RemoveAll(child.Path)
			return err
		}
		if err := os.Rename(child.Path, destination); err != nil {
			_ = os.RemoveAll(child.Path)
			return err
		}
	}
	return nil
}

// HydrateMissingProjectFiles completes a private partial request base with
// safe files from the current project without replacing any historical file
// already present in that base. Patch/read/barrier paths must be proven present
// separately before this compatibility operation is selected.
func HydrateMissingProjectFiles(target, source string) error {
	return HydrateMissingProjectFilesExcept(target, source, nil)
}

// HydrateMissingProjectFilesExcept is HydrateMissingProjectFiles with a set of
// paths left absent on purpose.
//
// It exists for the paths the plan's patch CREATES. Those are absent from the
// archive because they did not exist when the request was planned, which is
// correct. Hydrating them from the current project would only matter when a
// peer created the same path meanwhile — and then the creation hunk fails to
// apply, turning a perfectly ordinary collision into an unrecoverable patch
// error. Leaving them absent keeps the base faithful to the tree the patch was
// authored against, so the candidate applies cleanly and the collision is
// decided where it belongs: the real three-way merge at Apply (ADR-0035).
func HydrateMissingProjectFilesExcept(target, source string, skip []string) error {
	root, err := filepath.Abs(source)
	if err != nil {
		return err
	}
	destination, err := filepath.Abs(target)
	if err != nil {
		return err
	}
	if filepath.Clean(root) == filepath.Clean(destination) {
		return errors.New("partial base target must differ from project source")
	}
	excluded := make(map[string]bool, len(skip))
	for _, path := range skip {
		if trimmed := strings.TrimSpace(path); trimmed != "" {
			excluded[filepath.ToSlash(filepath.Clean(trimmed))] = true
		}
	}
	return copyEligibleProjectFiles(root, destination, true, excluded)
}
