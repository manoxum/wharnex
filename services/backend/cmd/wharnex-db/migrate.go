package main

import (
	"context"
	"errors"
	"kernl.local/harness/backend/internal/automationhold"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/persistence/migration"
	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/uitesting/sessionvault"
	"os"
)

func run(ctx context.Context, direction, file, postgresURL string) (migration.Report, error) {
	if postgresURL == "" || persistence.IsSQLite(postgresURL) {
		return migration.Report{}, errors.New("WHARNEX_MIGRATION_DATABASE_URL must name a PostgreSQL database")
	}
	if direction == "postgres-to-sqlite" {
		return migration.ToSQLite(ctx, postgresURL, file)
	}
	if direction != "sqlite-to-postgres" {
		return migration.Report{}, errors.New("unknown migration direction")
	}
	if _, err := os.Stat(file); err != nil {
		return migration.Report{}, errors.New("SQLite source does not exist")
	}
	target, err := persistence.OpenReady(ctx, postgresURL)
	if err != nil {
		return migration.Report{}, err
	}
	defer target.Close()
	return migration.FromSQLite(ctx, file, target, func() error {
		if err := migration.RequireEmpty(ctx, target); err != nil {
			return err
		}
		// Copy verifies that every existing destination table is empty. An empty
		// clone of the pre-migration schema also carries retired historical tables.

		store, err := session.NewSQLStore(ctx, postgresURL, "")
		if err != nil {
			return err
		}
		defer store.Close()
		holds, err := automationhold.OpenPostgres(ctx, postgresURL, automationhold.Catalog{})
		if err != nil {
			return err
		}
		defer holds.Close()
		vault, err := sessionvault.OpenPostgres(ctx, postgresURL)
		if err != nil {
			return err
		}
		defer vault.Close()
		return nil
	})
}
