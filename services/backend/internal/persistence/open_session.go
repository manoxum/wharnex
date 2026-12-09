package persistence

import (
	"context"
	"database/sql"
	"fmt"
	"kernl.local/harness/backend/internal/persistence/schema"
	"os"
)

// OpenSession initializes only the selected engine; a failed PostgreSQL never falls back.
func OpenSession(ctx context.Context, address, postgresSchema string) (*sql.DB, error) {
	db, err := OpenReady(ctx, address)
	if err != nil {
		return nil, err
	}
	if IsSQLite(address) {
		err = schema.Initialize(ctx, db)
	} else {
		_, err = db.ExecContext(ctx, postgresSchema)
	}
	if err != nil {
		db.Close()
		return nil, fmt.Errorf("initialize application storage: %w", err)
	}
	if IsSQLite(address) {
		file, _ := SQLitePath(address)
		marker, err := os.OpenFile(file+".initialized", os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err == nil {
			_, err = marker.WriteString("sqlite-schema-v1\n")
			if err == nil {
				err = marker.Sync()
			}
			marker.Close()
		}
		if err != nil && !os.IsExist(err) {
			db.Close()
			return nil, err
		}
	}
	return db, nil
}
func IsSQLiteDB(db *sql.DB) bool {
	marker, ok := db.Driver().(interface{ Dialect() string })
	return ok && marker.Dialect() == "sqlite"
}
