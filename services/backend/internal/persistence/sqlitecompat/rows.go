package sqlitecompat

import (
	"database/sql/driver"
	"strings"
	"time"
)

type rows struct {
	driver.Rows
	temporal []bool
}

func wrapRows(raw driver.Rows) driver.Rows {
	temporal := make([]bool, len(raw.Columns()))
	for i, name := range raw.Columns() {
		name = strings.ReplaceAll(strings.ToLower(name), " ", "")
		temporal[i] = name == "now()" || strings.HasPrefix(name, "min(created_at)") || strings.HasPrefix(name, "min(not_before)")
	}
	return &rows{Rows: raw, temporal: temporal}
}
func (r *rows) Next(values []driver.Value) error {
	if err := r.Rows.Next(values); err != nil {
		return err
	}
	for i, temporal := range r.temporal {
		if r.ColumnTypeDatabaseTypeName(i) == "JSON" {
			if text, ok := values[i].(string); ok {
				values[i] = []byte(text)
			}
		}
		if !temporal || values[i] == nil {
			continue
		}
		if value, ok := values[i].(string); ok {
			if parsed, err := time.Parse(TimestampFormat, value); err == nil {
				values[i] = parsed
			}
		}
	}
	return nil
}
func (r *rows) ColumnTypeDatabaseTypeName(index int) string {
	if types, ok := r.Rows.(driver.RowsColumnTypeDatabaseTypeName); ok {
		return types.ColumnTypeDatabaseTypeName(index)
	}
	return ""
}
