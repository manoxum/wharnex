// Package schema owns the versioned SQLite application schema.
package schema

import (
	"context"
	"database/sql"
	_ "embed"
	"fmt"
)

const ApplicationID = 0x57484e58

//go:embed 001_application.sql
var application string

func Initialize(ctx context.Context, db *sql.DB) error {
	var version int
	if err := db.QueryRowContext(ctx, "PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	if version > 1 {
		return fmt.Errorf("SQLite database schema is newer than this application")
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, application); err != nil {
		return fmt.Errorf("initialize SQLite schema: %w", err)
	}
	return tx.Commit()
}
