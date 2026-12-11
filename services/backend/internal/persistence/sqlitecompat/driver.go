// Package sqlitecompat implements the existing application's SQL contract on SQLite.
package sqlitecompat

import (
	"database/sql"
	"database/sql/driver"
	"modernc.org/sqlite"
)

const DriverName = "wharnex-sqlite"
const NativeDriverName = "wharnex-sqlite-native"

var native = &sqlite.Driver{}

func init() {
	registerFunctions(native)
	sql.Register(DriverName, adapter{})
	sql.Register(NativeDriverName, adapter{nativeSQL: true})
}

type adapter struct{ nativeSQL bool }

func (a adapter) Open(dsn string) (driver.Conn, error) {
	raw, err := native.Open(dsn)
	if err != nil {
		return nil, err
	}
	return &connection{Conn: raw, nativeSQL: a.nativeSQL}, nil
}

func (adapter) Dialect() string { return "sqlite" }
