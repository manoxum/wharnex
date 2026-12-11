package migration

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/persistence/schema"
	"os"
	"path/filepath"
)

func ToSQLite(ctx context.Context, sourceURL, destination string) (Report, error) {
	destination, err := filepath.Abs(destination)
	if err != nil {
		return Report{}, err
	}
	if _, err = os.Lstat(destination); !os.IsNotExist(err) {
		return Report{}, errors.New("SQLite destination already exists or cannot be inspected; it was not overwritten")
	}
	source, err := persistence.OpenReady(ctx, sourceURL)
	if err != nil {
		return Report{}, err
	}
	defer source.Close()
	release, err := offlinePostgres(ctx, source)
	if err != nil {
		return Report{}, err
	}
	defer release()
	if err = os.MkdirAll(filepath.Dir(destination), 0700); err != nil {
		return Report{}, err
	}
	temp, err := os.CreateTemp(filepath.Dir(destination), ".wharnex-migration-*.sqlite")
	if err != nil {
		return Report{}, err
	}
	temporary := temp.Name()
	temp.Close()
	defer func() { os.Remove(temporary); os.Remove(temporary + "-wal"); os.Remove(temporary + "-shm") }()
	target, err := persistence.OpenReady(ctx, persistence.SQLiteURL(temporary))
	if err != nil {
		return Report{}, err
	}
	defer target.Close()
	if err = schema.Initialize(ctx, target); err != nil {
		return Report{}, err
	}
	report, err := Copy(ctx, source, target)
	if err != nil {
		return Report{}, err
	}
	var integrity string
	if err = target.QueryRowContext(ctx, `PRAGMA integrity_check`).Scan(&integrity); err != nil || integrity != "ok" {
		return Report{}, errors.New("SQLite integrity verification failed")
	}
	var busy, log, checkpointed int
	if err = target.QueryRowContext(ctx, `PRAGMA wal_checkpoint(TRUNCATE)`).Scan(&busy, &log, &checkpointed); err != nil || busy != 0 {
		return Report{}, errors.New("SQLite checkpoint did not complete")
	}
	if err = target.Close(); err != nil {
		return Report{}, err
	}
	file, err := os.OpenFile(temporary, os.O_RDWR, 0600)
	if err != nil {
		return Report{}, err
	}
	err = file.Sync()
	file.Close()
	if err != nil {
		return Report{}, err
	}
	// A same-directory hard link atomically publishes without replacing any file.
	// On unsupported filesystems fail closed rather than use an overwriting rename.
	if err = os.Link(temporary, destination); err != nil {
		return Report{}, fmt.Errorf("publish verified SQLite database without overwrite: %w", err)
	}
	if err = receiptFile(destination, report); err != nil {
		return Report{}, err
	}
	return report, nil
}
func FromSQLite(ctx context.Context, file string, target *sql.DB, prepare func() error) (Report, error) {
	lease, err := offlineSQLite(ctx, file)
	if err != nil {
		return Report{}, err
	}
	defer lease.Release()
	source, err := persistence.OpenReady(ctx, persistence.SQLiteURL(file))
	if err != nil {
		return Report{}, err
	}
	defer source.Close()
	release, err := offlinePostgres(ctx, target)
	if err != nil {
		return Report{}, err
	}
	defer release()
	if prepare != nil {
		if err = prepare(); err != nil {
			return Report{}, err
		}
	}
	return Copy(ctx, source, target)
}
