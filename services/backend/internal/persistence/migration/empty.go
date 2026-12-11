package migration

import (
	"context"
	"database/sql"
	"fmt"
)

type rowQueryer interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

// RequireEmpty runs before any destination schema maintenance in a rollback.
func RequireEmpty(ctx context.Context, db *sql.DB) error {
	tables, err := catalog(ctx, db)
	if err != nil {
		return err
	}
	return emptyTables(ctx, db, tables)
}
func emptyTables(ctx context.Context, db rowQueryer, tables []table) error {
	for _, item := range tables {
		var count int
		if err := db.QueryRowContext(ctx, `SELECT count(*) FROM `+quote(item.name)).Scan(&count); err != nil {
			return err
		}
		if count == 0 {
			continue
		}
		if item.name == "harness_chat_agent_provider_state" && count == 1 {
			var seed int
			err := db.QueryRowContext(ctx, `SELECT count(*) FROM harness_chat_agent_provider_state WHERE provider='chatgpt' AND paused=false AND paused_until IS NULL AND reason='' AND rate_limit_level=0 AND last_rate_limit_at IS NULL AND last_rate_limit_source='' AND last_valid_bundle_at IS NULL`).Scan(&seed)
			if err == nil && seed == 1 {
				continue
			}
		}
		return fmt.Errorf("destination table %s already contains records; it was not overwritten", item.name)
	}
	return nil
}
