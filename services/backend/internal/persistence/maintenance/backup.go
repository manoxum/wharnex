// Package maintenance owns explicit human backups and resets of local application data.
package maintenance

import (
	"context"
	"errors"
	"kernl.local/harness/backend/internal/persistence"
	"os"
	"path/filepath"
)

// Backup uses SQLite's consistent online snapshot instead of copying a live WAL file.
func Backup(ctx context.Context, source, destination string) error {
	if _, err := os.Stat(source); err != nil {
		return errors.New("SQLite source is missing")
	}
	if _, err := os.Lstat(destination); !os.IsNotExist(err) {
		return errors.New("backup destination already exists or cannot be inspected")
	}
	if err := os.MkdirAll(filepath.Dir(destination), 0700); err != nil {
		return err
	}
	file, err := os.CreateTemp(filepath.Dir(destination), ".wharnex-backup-*.sqlite")
	if err != nil {
		return err
	}
	temp := file.Name()
	file.Close()
	defer os.Remove(temp)
	db, err := persistence.OpenReady(ctx, persistence.SQLiteURL(source))
	if err != nil {
		return err
	}
	defer db.Close()
	if _, err = db.ExecContext(ctx, `VACUUM INTO $1`, temp); err != nil {
		return err
	}
	snapshot, err := persistence.OpenReady(ctx, persistence.SQLiteURL(temp))
	if err != nil {
		return err
	}
	var integrity string
	err = snapshot.QueryRowContext(ctx, `PRAGMA integrity_check`).Scan(&integrity)
	closeErr := snapshot.Close()
	if err != nil || integrity != "ok" {
		return errors.New("backup integrity verification failed")
	}
	if closeErr != nil {
		return closeErr
	}
	saved, err := os.OpenFile(temp, os.O_RDWR, 0600)
	if err != nil {
		return err
	}
	err = saved.Sync()
	saved.Close()
	if err != nil {
		return err
	}
	return os.Link(temp, destination)
}
