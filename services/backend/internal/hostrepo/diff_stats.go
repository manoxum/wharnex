package hostrepo

import (
	"context"

	"kernl.local/harness/backend/internal/hostrepo/worktreestats"
)

// DiffStat is a compact line-level summary used by list views.
type DiffStat = worktreestats.Stat

// WorktreeStats returns line counts for tracked/staged and untracked files.
func WorktreeStats(ctx context.Context, root string) map[string]DiffStat {
	return worktreestats.Read(ctx, root)
}
