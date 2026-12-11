package migration

import (
	"context"
	"database/sql"
	"fmt"
	"kernl.local/harness/backend/internal/persistence"
	"strings"
)

type TableReport struct {
	Table  string `json:"table"`
	Rows   int    `json:"rows"`
	SHA256 string `json:"sha256"`
}
type Report struct {
	Tables []TableReport `json:"tables"`
}

// Copy runs on a source snapshot and an unpublished/empty destination transaction.
// The caller holds both runtime ownership leases until publication/cutover.
func Copy(ctx context.Context, source, target *sql.DB) (Report, error) {
	sourceTables, err := catalog(ctx, source)
	if err != nil {
		return Report{}, err
	}
	if err = prepareHistorical(ctx, sourceTables, target); err != nil {
		return Report{}, err
	}
	targetTables, err := catalog(ctx, target)
	if err != nil {
		return Report{}, err
	}
	if err = compatible(sourceTables, targetTables); err != nil {
		return Report{}, err
	}
	options := &sql.TxOptions{ReadOnly: true, Isolation: sql.LevelRepeatableRead}
	if persistence.IsSQLiteDB(source) {
		options = nil
	}
	snapshot, err := source.BeginTx(ctx, options)
	if err != nil {
		return Report{}, err
	}
	defer snapshot.Rollback()
	tx, err := target.BeginTx(ctx, nil)
	if err != nil {
		return Report{}, err
	}
	defer tx.Rollback()
	if err = emptyTables(ctx, tx, targetTables); err != nil {
		return Report{}, err
	}
	targetByName := map[string]table{}
	for _, item := range targetTables {
		targetByName[item.name] = item
	}
	var report Report
	for _, item := range sourceTables {
		var count int
		if err = tx.QueryRowContext(ctx, `SELECT count(*) FROM `+quote(item.name)).Scan(&count); err != nil {
			return report, err
		}
		// Only the schema's provider seed may be replaced; no user records may exist.
		if count > 0 && (item.name != "harness_chat_agent_provider_state" || count != 1) {
			return Report{}, fmt.Errorf("destination %s is not empty", item.name)
		}
		if _, err = tx.ExecContext(ctx, `DELETE FROM `+quote(item.name)); err != nil {
			return Report{}, err
		}
		copied, err := copyTable(ctx, snapshot, tx, item, aligned(item, targetByName[item.name]))
		if err != nil {
			return Report{}, fmt.Errorf("copy %s: %w", item.name, err)
		}
		report.Tables = append(report.Tables, copied)
	}
	if !persistence.IsSQLiteDB(target) {
		for _, item := range sourceTables {
			for i, column := range item.columns {
				if column != "id" || !strings.Contains(item.types[i], "int") {
					continue
				}
				var sequence sql.NullString
				if err = tx.QueryRowContext(ctx, `SELECT pg_get_serial_sequence($1,'id')`, item.name).Scan(&sequence); err != nil {
					return Report{}, err
				}
				if sequence.Valid {
					if _, err = tx.ExecContext(ctx, `SELECT setval($1,COALESCE((SELECT max(id) FROM `+quote(item.name)+`),1),(SELECT count(*)>0 FROM `+quote(item.name)+`))`, sequence.String); err != nil {
						return Report{}, err
					}
				}
			}
		}
	}
	if err = snapshot.Commit(); err != nil {
		return Report{}, err
	}
	if err = tx.Commit(); err != nil {
		return Report{}, err
	}
	return report, nil
}
func copyTable(ctx context.Context, source queryer, target *sql.Tx, item, destination table) (TableReport, error) {
	columns := make([]string, len(item.columns))
	params := make([]string, len(columns))
	for i, name := range item.columns {
		columns[i] = quote(name)
		params[i] = fmt.Sprintf("$%d", i+1)
	}
	rows, err := source.QueryContext(ctx, `SELECT `+strings.Join(columns, ",")+` FROM `+quote(item.name))
	if err != nil {
		return TableReport{}, err
	}
	var hashes [][32]byte
	for rows.Next() {
		values, err := scan(rows, len(columns))
		if err != nil {
			rows.Close()
			return TableReport{}, err
		}
		sum, err := rowHash(values, item)
		if err != nil {
			rows.Close()
			return TableReport{}, err
		}
		hashes = append(hashes, sum)
		for i, value := range values {
			if strings.Contains(destination.types[i], "bool") {
				values[i], err = normalize(value, "boolean")
				if err != nil {
					rows.Close()
					return TableReport{}, err
				}
			}
		}
		if _, err = target.ExecContext(ctx, `INSERT INTO `+quote(item.name)+` (`+strings.Join(columns, ",")+`) VALUES (`+strings.Join(params, ",")+`)`, values...); err != nil {
			rows.Close()
			return TableReport{}, err
		}
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return TableReport{}, err
	}
	expected := digest(hashes)
	verified, err := target.QueryContext(ctx, `SELECT `+strings.Join(columns, ",")+` FROM `+quote(item.name))
	if err != nil {
		return TableReport{}, err
	}
	var actual [][32]byte
	for verified.Next() {
		values, err := scan(verified, len(columns))
		if err != nil {
			verified.Close()
			return TableReport{}, err
		}
		sum, err := rowHash(values, destination)
		if err != nil {
			verified.Close()
			return TableReport{}, err
		}
		actual = append(actual, sum)
	}
	err = verified.Err()
	verified.Close()
	if err != nil {
		return TableReport{}, err
	}
	if len(actual) != len(hashes) || digest(actual) != expected {
		return TableReport{}, fmt.Errorf("row count/content verification failed")
	}
	return TableReport{Table: item.name, Rows: len(hashes), SHA256: expected}, nil
}
