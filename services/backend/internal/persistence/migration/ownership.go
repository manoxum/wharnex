package migration

import (
	"context"
	"database/sql"
	"errors"
	"kernl.local/harness/backend/internal/persistence/filelease"
	"time"
)

const runtimeOwnerKey int64 = 0x57484e5801

func offlinePostgres(ctx context.Context, db *sql.DB) (func(), error) {
	conn, err := db.Conn(ctx)
	if err != nil {
		return nil, err
	}
	var held bool
	if err = conn.QueryRowContext(ctx, `SELECT pg_try_advisory_lock($1)`, runtimeOwnerKey).Scan(&held); err != nil {
		conn.Close()
		return nil, err
	}
	if !held {
		conn.Close()
		return nil, errors.New("stop every application backend before migration; the PostgreSQL source is still active")
	}
	return func() {
		cleanup, cancel := context.WithTimeout(context.Background(), time.Second)
		defer cancel()
		_, _ = conn.ExecContext(cleanup, `SELECT pg_advisory_unlock($1)`, runtimeOwnerKey)
		conn.Close()
	}, nil
}
func offlineSQLite(ctx context.Context, file string) (*filelease.Lease, error) {
	wait, cancel := context.WithTimeout(ctx, 200*time.Millisecond)
	defer cancel()
	lease, err := filelease.Acquire(wait, file, nil, nil)
	if err != nil {
		return nil, errors.New("stop every application backend before migration; SQLite ownership is unavailable")
	}
	return lease, nil
}
