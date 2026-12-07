package publicationstate

import (
	"context"
	"strconv"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
	"kernl.local/harness/backend/internal/hostrepo"
)

type Check struct {
	Repositories []Repository `json:"repositories"`
	Incomplete   bool         `json:"incomplete,omitempty"`
}

type Repository struct {
	Path        string `json:"path"`
	Branch      string `json:"branch,omitempty"`
	Upstream    string `json:"upstream,omitempty"`
	Uncommitted bool   `json:"uncommitted,omitempty"`
	Outgoing    int    `json:"outgoing,omitempty"`
	Uncompared  bool   `json:"uncompared,omitempty"`
}

// Inspect reads publication state from Git's local refs without contacting a remote.
func Inspect(ctx context.Context, root string) Check {
	result := Check{Repositories: []Repository{}}
	units, err := hostrepo.InspectUnits(ctx, root)
	if err != nil {
		result.Incomplete = true
		return result
	}
	for _, unit := range units.List {
		if ctx.Err() != nil {
			result.Incomplete = true
			break
		}
		if !unit.Initialized && !unit.IsRoot() {
			continue
		}
		if !unit.Integrable() {
			result.Incomplete = true
			continue
		}
		entry := Repository{
			Path: unit.Path, Branch: unit.Topology.Branch,
		}
		ahead, statusErr := measureStatus(ctx, unit.Root, &entry)
		if statusErr != nil {
			result.Incomplete = true
		}
		if unit.Topology.HeadBorn {
			if err := measureOutgoing(ctx, unit.Root, ahead, &entry); err != nil {
				result.Incomplete = true
			}
		}
		if entry.Uncommitted || entry.Outgoing > 0 || entry.Uncompared {
			result.Repositories = append(result.Repositories, entry)
		}
	}
	return result
}

// Measure only the presence of edits. Normal untracked-file mode can report a
// whole directory without walking its files, and each submodule is checked once
// as its own worktree. Changed gitlinks still show up in the parent.
func measureStatus(ctx context.Context, root string, entry *Repository) (int, error) {
	out, err := gitops.Output(ctx, root, "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=normal", "--ignore-submodules=dirty", "--no-renames")
	if err != nil {
		return -1, err
	}
	ahead := -1
	for _, record := range strings.Split(out, "\x00") {
		if numbers, ok := strings.CutPrefix(record, "# branch.ab +"); ok {
			if count, _, found := strings.Cut(numbers, " "); found {
				if parsed, countErr := strconv.Atoi(count); countErr == nil {
					ahead = parsed
				}
			}
		}
		if record != "" && record[0] != '#' {
			entry.Uncommitted = true
		}
	}
	return ahead, nil
}

func measureOutgoing(ctx context.Context, root string, ahead int, entry *Repository) error {
	upstream, upstreamErr := gitops.Combined(ctx, root, "rev-parse", "--symbolic-full-name", "@{upstream}")
	if upstreamErr == nil && strings.HasPrefix(upstream, "refs/remotes/") {
		entry.Upstream = strings.TrimPrefix(upstream, "refs/remotes/")
		if ahead >= 0 {
			entry.Outgoing = ahead
			return nil
		}
		return countOutgoing(ctx, root, entry, upstream+"..HEAD")
	}
	tracking, err := gitops.Combined(ctx, root, "for-each-ref", "--count=1", "--format=%(refname)", "refs/remotes")
	if err != nil {
		return err
	}
	if tracking != "" {
		return countOutgoing(ctx, root, entry, "HEAD", "--not", "--remotes")
	}
	remotes, err := gitops.Combined(ctx, root, "remote")
	entry.Uncompared = err == nil && remotes != ""
	return err
}

func countOutgoing(ctx context.Context, root string, entry *Repository, revisions ...string) error {
	out, err := gitops.Combined(ctx, root, append([]string{"rev-list", "--count"}, revisions...)...)
	if err != nil {
		return err
	}
	entry.Outgoing, err = strconv.Atoi(out)
	return err
}
