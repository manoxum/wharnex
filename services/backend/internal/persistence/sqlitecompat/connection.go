package sqlitecompat

import (
	"context"
	"database/sql/driver"
	"encoding/json"
	"kernl.local/harness/backend/internal/persistence/dialect"
	"time"
)

const TimestampFormat = "2006-01-02T15:04:05.000000000Z"

type connection struct {
	driver.Conn
	transaction bool
	readOnly    bool
	nativeSQL   bool
}

func (c *connection) Prepare(query string) (driver.Stmt, error) {
	return c.PrepareContext(context.Background(), query)
}
func (c *connection) PrepareContext(ctx context.Context, query string) (driver.Stmt, error) {
	compiled, err := c.compile(query)
	if err != nil {
		return nil, err
	}
	raw, err := c.Conn.(driver.ConnPrepareContext).PrepareContext(ctx, compiled)
	if err != nil {
		return nil, err
	}
	return &statement{Stmt: raw}, nil
}
func (c *connection) Begin() (driver.Tx, error) {
	return c.BeginTx(context.Background(), driver.TxOptions{})
}
func (c *connection) BeginTx(ctx context.Context, options driver.TxOptions) (driver.Tx, error) {
	if options.ReadOnly {
		if _, err := c.Conn.(driver.ExecerContext).ExecContext(ctx, "PRAGMA query_only=ON", nil); err != nil {
			return nil, err
		}
	}
	raw, err := c.Conn.(driver.ConnBeginTx).BeginTx(ctx, options)
	if err != nil {
		if options.ReadOnly {
			_, _ = c.Conn.(driver.ExecerContext).ExecContext(ctx, "PRAGMA query_only=OFF", nil)
		}
		return nil, err
	}
	c.transaction = true
	c.readOnly = options.ReadOnly
	return &transaction{Tx: raw, connection: c}, nil
}
func (c *connection) compile(query string) (string, error) {
	if c.readOnly {
		if err := dialect.ReadOnly(query); err != nil {
			return "", err
		}
	}
	if c.nativeSQL {
		return query, dialect.NativeSQL(query)
	}
	return dialect.Compile(query, c.transaction)
}

type transaction struct {
	driver.Tx
	connection *connection
}

func (t *transaction) Commit() error {
	err := t.Tx.Commit()
	if err != nil {
		_ = t.Tx.Rollback()
	}
	t.reset()
	return err
}
func (t *transaction) Rollback() error { err := t.Tx.Rollback(); t.reset(); return err }
func (t *transaction) reset() {
	if t.connection.readOnly {
		_, _ = t.connection.Conn.(driver.ExecerContext).ExecContext(context.Background(), "PRAGMA query_only=OFF", nil)
	}
	t.connection.transaction = false
	t.connection.readOnly = false
}
func (c *connection) CheckNamedValue(value *driver.NamedValue) error {
	switch v := value.Value.(type) {
	case time.Time:
		value.Value = v.UTC().Truncate(time.Microsecond).Format(TimestampFormat)
		return nil
	case []string:
		b, err := json.Marshal(v)
		value.Value = string(b)
		return err
	case json.RawMessage:
		value.Value = []byte(v)
		return nil
	}
	return driver.ErrSkip
}
func (c *connection) ExecContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Result, error) {
	compiled, err := c.compile(query)
	if err != nil {
		return nil, err
	}
	return c.Conn.(driver.ExecerContext).ExecContext(ctx, compiled, args)
}
func (c *connection) QueryContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	compiled, err := c.compile(query)
	if err != nil {
		return nil, err
	}
	raw, err := c.Conn.(driver.QueryerContext).QueryContext(ctx, compiled, args)
	if err != nil {
		return nil, err
	}
	return wrapRows(raw), nil
}
