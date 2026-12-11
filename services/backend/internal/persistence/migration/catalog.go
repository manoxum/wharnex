// Package migration copies application records between offline database engines.
package migration

import (
	"context"
	"database/sql"
	"fmt"
	"kernl.local/harness/backend/internal/persistence"
	"regexp"
	"strings"
)

var owned = regexp.MustCompile(`^(harness_[a-z0-9_]+|wharnex_[a-z0-9_]+|legacy_session_migrations)$`)

type table struct {
	name    string
	columns []string
	types   []string
}
type queryer interface {
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
}

func quote(name string) string { return `"` + strings.ReplaceAll(name, `"`, `""`) + `"` }
func catalog(ctx context.Context, db *sql.DB) ([]table, error) {
	query := `SELECT table_name FROM information_schema.tables WHERE table_schema=current_schema() AND table_type='BASE TABLE' ORDER BY table_name`
	if persistence.IsSQLiteDB(db) {
		query = `SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`
	}
	rows, err := db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	var names []string
	for rows.Next() {
		var name string
		if err = rows.Scan(&name); err != nil {
			rows.Close()
			return nil, err
		}
		if !owned.MatchString(name) {
			rows.Close()
			return nil, fmt.Errorf("unsupported table %q; migration will not discard unknown application data", name)
		}
		names = append(names, name)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, err
	}
	result := make([]table, 0, len(names))
	for _, name := range names {
		sample, err := db.QueryContext(ctx, `SELECT * FROM `+quote(name)+` LIMIT 0`)
		if err != nil {
			return nil, err
		}
		columns, err := sample.Columns()
		if err != nil {
			sample.Close()
			return nil, err
		}
		types, err := sample.ColumnTypes()
		sample.Close()
		if err != nil {
			return nil, err
		}
		item := table{name: name, columns: columns, types: make([]string, len(types))}
		for i, t := range types {
			item.types[i] = strings.ToLower(t.DatabaseTypeName())
		}
		result = append(result, item)
	}
	return result, nil
}
func compatible(source, target []table) error {
	targetByName := map[string]table{}
	for _, item := range target {
		targetByName[item.name] = item
	}
	for _, item := range source {
		other, ok := targetByName[item.name]
		if !ok {
			return fmt.Errorf("unsupported source table %s", item.name)
		}
		if len(item.columns) != len(other.columns) {
			return fmt.Errorf("schema mismatch in %s; no columns were discarded", item.name)
		}
		for _, column := range item.columns {
			found := false
			for _, candidate := range other.columns {
				if column == candidate {
					found = true
					break
				}
			}
			if !found {
				return fmt.Errorf("schema mismatch in %s.%s; migrate with a compatible application version", item.name, column)
			}
		}
	}
	// Missing auxiliary tables may be empty in older installations. Core tables are mandatory.
	for _, required := range []string{"harness_sessions", "harness_events", "harness_tasks", "harness_workspace_chats", "harness_chat_items"} {
		found := false
		for _, item := range source {
			if item.name == required {
				found = true
			}
		}
		if !found {
			return fmt.Errorf("source table %s is missing", required)
		}
	}
	return nil
}
