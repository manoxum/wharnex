package runtime

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"kernl.local/harness/backend/internal/app/database/contracts"
	"kernl.local/harness/backend/internal/persistence"
	"net/url"
	"strconv"
	"strings"
	"time"
)

func ParseInternal(raw string) (contracts.Connection, error) {
	if persistence.IsSQLite(raw) {
		if _, err := persistence.SQLitePath(raw); err != nil {
			return contracts.Connection{}, err
		}
		return contracts.Connection{LocalSQLiteURL: raw}, nil
	}
	parsed, err := url.Parse(strings.TrimSpace(raw))
	if err != nil {
		return contracts.Connection{}, errors.New("invalid internal database configuration")
	}
	var user, password string
	if parsed.User != nil {
		user = parsed.User.Username()
		password, _ = parsed.User.Password()
	}
	port, _ := strconv.Atoi(parsed.Port())
	ssl := parsed.Query().Get("sslmode")
	if ssl == "" {
		ssl = "prefer"
	}
	return contracts.Connection{Host: parsed.Hostname(), Port: port, Database: strings.TrimPrefix(parsed.Path, "/"), User: user, Password: password, SSLMode: ssl}, nil
}
func OpenSQLite(address string) (*sql.DB, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	db, err := persistence.OpenNative(address)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(2)
	if err = db.PingContext(ctx); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}
func ConfigureTransaction(ctx context.Context, db *sql.DB, tx *sql.Tx, readOnly bool, timeout time.Duration) error {
	if persistence.IsSQLiteDB(db) {
		return nil
	} // query_only and cancellation are enforced by the SQLite adapter.
	if readOnly {
		if _, err := tx.ExecContext(ctx, `SET LOCAL default_transaction_read_only = on`); err != nil {
			return err
		}
	}
	if _, err := tx.ExecContext(ctx, fmt.Sprintf(`SET LOCAL statement_timeout = %d`, timeout.Milliseconds())); err != nil {
		return err
	}
	_, err := tx.ExecContext(ctx, `SET LOCAL lock_timeout = 3000`)
	return err
}
