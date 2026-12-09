package runtime

import (
	"context"
	"kernl.local/harness/backend/internal/app/database/contracts"
	"strings"
)

func InspectSQLite(ctx context.Context, address string) (contracts.Catalog, error) {
	db, err := OpenSQLite(address)
	if err != nil {
		return contracts.Catalog{}, err
	}
	defer db.Close()
	catalog := contracts.Catalog{Database: "Wharnex", Tables: []contracts.Table{}}
	if err = db.QueryRowContext(ctx, `SELECT sqlite_version()`).Scan(&catalog.Version); err != nil {
		return catalog, err
	}
	rows, err := db.QueryContext(ctx, `SELECT name,type FROM sqlite_schema WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name`)
	if err != nil {
		return catalog, err
	}
	for rows.Next() {
		var table contracts.Table
		var kind string
		table.Schema = "main"
		table.Columns = []contracts.Column{}
		if err = rows.Scan(&table.Name, &kind); err != nil {
			rows.Close()
			return catalog, err
		}
		table.Type = "BASE TABLE"
		if kind == "view" {
			table.Type = "VIEW"
		}
		catalog.Tables = append(catalog.Tables, table)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return catalog, err
	}
	for i, table := range catalog.Tables {
		columns, err := db.QueryContext(ctx, `SELECT name,type,"notnull" FROM pragma_table_info($1) ORDER BY cid`, table.Name)
		if err != nil {
			return catalog, err
		}
		for columns.Next() {
			var column contracts.Column
			var required bool
			if err = columns.Scan(&column.Name, &column.DataType, &required); err != nil {
				columns.Close()
				return catalog, err
			}
			column.Nullable = !required
			column.DataType = strings.ToLower(column.DataType)
			catalog.Tables[i].Columns = append(catalog.Tables[i].Columns, column)
		}
		err = columns.Err()
		columns.Close()
		if err != nil {
			return catalog, err
		}
	}
	return catalog, nil
}
