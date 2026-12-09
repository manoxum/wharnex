// Package database composes the trusted runtime SQL connection boundary.
package database

import (
	"context"
	"database/sql"
	"kernl.local/harness/backend/internal/app/database/contracts"
	"kernl.local/harness/backend/internal/app/database/runtime"
	"time"
)

type Connection = contracts.Connection
type Column = contracts.Column
type Table = contracts.Table
type Catalog = contracts.Catalog
type QueryResult = contracts.QueryResult

func ParseInternal(address string) (Connection, error) { return runtime.ParseInternal(address) }
func OpenSQLite(address string) (*sql.DB, error)       { return runtime.OpenSQLite(address) }
func InspectSQLite(ctx context.Context, address string) (Catalog, error) {
	return runtime.InspectSQLite(ctx, address)
}
func ConfigureTransaction(ctx context.Context, db *sql.DB, tx *sql.Tx, readOnly bool, timeout time.Duration) error {
	return runtime.ConfigureTransaction(ctx, db, tx, readOnly, timeout)
}
