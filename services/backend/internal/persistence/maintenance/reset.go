package maintenance

import (
	"context"
	"errors"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/persistence/filelease"
	"regexp"
	"time"
)

// Reset is called only after the CLI's explicit typed reset authorization.
// It preserves the file identity/engine marker and never touches PostgreSQL backups.
func Reset(ctx context.Context, file string) error {
	if _, err := persistence.SQLitePath(persistence.SQLiteURL(file)); err != nil {
		return err
	}
	bounded, cancel := context.WithTimeout(ctx, 250*time.Millisecond)
	defer cancel()
	lease, err := filelease.Acquire(bounded, file, nil, nil)
	if err != nil {
		return errors.New("stop every backend before resetting SQLite")
	}
	defer lease.Release()
	db, err := persistence.OpenReady(ctx, persistence.SQLiteURL(file))
	if err != nil {
		return err
	}
	defer db.Close()
	rows, err := db.QueryContext(ctx, `SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'`)
	if err != nil {
		return err
	}
	owned := regexp.MustCompile(`^(harness_[a-z0-9_]+|wharnex_[a-z0-9_]+|legacy_session_migrations)$`)
	var names []string
	for rows.Next() {
		var name string
		if err = rows.Scan(&name); err != nil {
			rows.Close()
			return err
		}
		if !owned.MatchString(name) {
			rows.Close()
			return errors.New("unexpected table; reset refused to discard unknown data")
		}
		names = append(names, name)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for _, name := range names {
		if _, err = tx.ExecContext(ctx, `DELETE FROM "`+name+`"`); err != nil {
			return err
		}
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO harness_chat_agent_provider_state(provider) VALUES('chatgpt')`); err != nil {
		return err
	}
	return tx.Commit()
}
