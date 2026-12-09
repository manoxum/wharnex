package sqlitecompat

import (
	"context"
	"database/sql/driver"
)

type statement struct{ driver.Stmt }

func (s *statement) ExecContext(ctx context.Context, args []driver.NamedValue) (driver.Result, error) {
	return s.Stmt.(driver.StmtExecContext).ExecContext(ctx, args)
}
func (s *statement) QueryContext(ctx context.Context, args []driver.NamedValue) (driver.Rows, error) {
	raw, err := s.Stmt.(driver.StmtQueryContext).QueryContext(ctx, args)
	if err != nil {
		return nil, err
	}
	return wrapRows(raw), nil
}
func (s *statement) Query(args []driver.Value) (driver.Rows, error) {
	raw, err := s.Stmt.Query(args)
	if err != nil {
		return nil, err
	}
	return wrapRows(raw), nil
}
