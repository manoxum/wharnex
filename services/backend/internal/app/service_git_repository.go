package app

import (
	"context"
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"kernl.local/harness/backend/internal/hostrepo"
	"kernl.local/harness/backend/internal/hostrepo/publicationstate"
)

type gitRepositoryContextKey struct{}

// WithGitRepository scopes one Git-surface request to a measured repository
// inside the project. The empty path selects the superproject. The path is
// validated against the measured repositories before any Git command runs, so a
// caller cannot use this surface as an arbitrary filesystem selector.
func WithGitRepository(ctx context.Context, repository string) context.Context {
	return context.WithValue(ctx, gitRepositoryContextKey{}, normalizeGitRepositoryPath(repository))
}

func (s *Service) GitPublicationCheck(ctx context.Context, sessionID string) (publicationstate.Check, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return publicationstate.Check{}, err
	}
	bounded, cancel := context.WithTimeout(ctx, 1500*time.Millisecond)
	defer cancel()
	return publicationstate.Inspect(bounded, item.ProjectPath), nil
}

// GitRepository describes one repository selectable by the Git UI. Paths are
// always project-relative; the superproject uses the empty path.
type GitRepository struct {
	Path          string `json:"path"`
	Label         string `json:"label"`
	Depth         int    `json:"depth"`
	Root          bool   `json:"root"`
	Initialized   bool   `json:"initialized"`
	Available     bool   `json:"available"`
	Unavailable   string `json:"unavailable,omitempty"`
	CurrentBranch string `json:"current_branch,omitempty"`
	Detached      bool   `json:"detached"`
	CommitSHA     string `json:"commit_sha,omitempty"`
}

func normalizeGitRepositoryPath(path string) string {
	path = filepath.ToSlash(strings.TrimSpace(path))
	path = strings.TrimPrefix(path, "./")
	path = strings.Trim(path, "/")
	if path == "." {
		return ""
	}
	return path
}

func requestedGitRepository(ctx context.Context) string {
	value, _ := ctx.Value(gitRepositoryContextKey{}).(string)
	return normalizeGitRepositoryPath(value)
}

// GitInventory is one measurement of every repository of a project. Measuring
// it costs several Git processes per repository, so the reads of one refresh,
// which ask for each repository in turn, share a single one.
type GitInventory struct {
	projectPath  string
	units        hostrepo.Units
	repositories []GitRepository
}

type gitInventoryContextKey struct{}

// WithGitInventory makes a read reuse an inventory instead of measuring the
// project again. Operations that change a repository must not use it: they
// need the state at the moment they act.
func WithGitInventory(ctx context.Context, inventory GitInventory) context.Context {
	return context.WithValue(ctx, gitInventoryContextKey{}, inventory)
}

// GitInventory measures the repositories of a session's project.
func (s *Service) GitInventory(ctx context.Context, sessionID string) (GitInventory, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return GitInventory{}, err
	}
	return measureGitInventory(ctx, item.ProjectPath)
}

func gitInventory(ctx context.Context, projectPath string) (GitInventory, error) {
	if shared, ok := ctx.Value(gitInventoryContextKey{}).(GitInventory); ok && shared.projectPath == projectPath {
		return shared, nil
	}
	return measureGitInventory(ctx, projectPath)
}

func measureGitInventory(ctx context.Context, projectPath string) (GitInventory, error) {
	units, err := hostrepo.InspectUnits(ctx, projectPath)
	if err != nil {
		return GitInventory{}, err
	}
	repositories := make([]GitRepository, 0, len(units.List))
	for _, unit := range units.List {
		entry := GitRepository{
			Path: unit.Path, Label: unit.Label(), Depth: unit.Depth, Root: unit.IsRoot(),
			Initialized: unit.Initialized, Available: unit.Integrable(), Unavailable: unit.Unmeasurable,
		}
		if unit.Measured {
			entry.CurrentBranch = unit.Topology.Branch
			entry.Detached = unit.Topology.Detached
			entry.CommitSHA = unit.Topology.HeadSHA
		}
		repositories = append(repositories, entry)
	}
	return GitInventory{projectPath: projectPath, units: units, repositories: repositories}, nil
}

// gitRepositoryRoot resolves the repository selected by the request and also
// returns the full measured inventory used by the frontend selector.
func (s *Service) gitRepositoryRoot(ctx context.Context, projectPath string) (root string, path string, repositories []GitRepository, err error) {
	unit, repositories, err := s.gitRepositoryUnit(ctx, projectPath)
	return unit.Root, unit.Path, repositories, err
}

// gitRepositoryUnit is gitRepositoryRoot with everything already measured
// about the selected repository.
func (s *Service) gitRepositoryUnit(ctx context.Context, projectPath string) (hostrepo.Unit, []GitRepository, error) {
	inventory, err := gitInventory(ctx, projectPath)
	if err != nil {
		return hostrepo.Unit{}, nil, err
	}
	units, repositories := inventory.units, slices.Clone(inventory.repositories)
	requested := requestedGitRepository(ctx)
	selected := slices.IndexFunc(units.List, func(unit hostrepo.Unit) bool { return unit.Path == requested })
	if selected < 0 {
		return hostrepo.Unit{}, repositories, fmt.Errorf("unknown project repository %q", requested)
	}
	unit := units.List[selected]
	if _, path, err := usableRepository(unit); err != nil {
		return hostrepo.Unit{Path: path}, repositories, err
	}
	return unit, repositories, nil
}

// gitRepositoryTarget resolves the selected repository for an operation on it
// alone, without measuring the other repositories of the project.
func (s *Service) gitRepositoryTarget(ctx context.Context, projectPath string) (root string, path string, err error) {
	requested := requestedGitRepository(ctx)
	unit, found, err := hostrepo.FindUnit(ctx, projectPath, requested)
	if err != nil {
		return "", "", err
	}
	if !found {
		return "", "", fmt.Errorf("unknown project repository %q", requested)
	}
	return usableRepository(unit)
}

func usableRepository(unit hostrepo.Unit) (root string, path string, err error) {
	if !unit.Integrable() {
		detail := strings.TrimSpace(unit.Unmeasurable)
		if detail == "" {
			detail = "the repository has no usable checkout"
		}
		return "", unit.Path, fmt.Errorf("repository %s is unavailable: %s", unit.Label(), detail)
	}
	return unit.Root, unit.Path, nil
}
