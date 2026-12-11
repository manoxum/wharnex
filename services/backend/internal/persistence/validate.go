package persistence

import (
	"database/sql"
	"errors"
	"kernl.local/harness/backend/internal/persistence/schema"
	"kernl.local/harness/backend/internal/persistence/sqlitecompat"
	"net/url"
	"os"
	"path/filepath"
)

// Inspect an existing file read-only before enabling WAL or creating schemas.
// A mistyped path must not turn another application's SQLite database into ours.
func validateFile(path string) error {
	info, err := os.Stat(path)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	if info.Size() == 0 {
		return nil
	}
	address := url.URL{Scheme: "file", Path: filepath.ToSlash(path), RawQuery: "mode=ro"}
	db, err := sql.Open(sqlitecompat.DriverName, address.String())
	if err != nil {
		return errors.New("could not inspect existing SQLite database")
	}
	defer db.Close()
	var application, version, count int
	if err = db.QueryRow(`PRAGMA application_id`).Scan(&application); err != nil {
		return errors.New("the selected file is not an accessible SQLite database")
	}
	if application == schema.ApplicationID {
		return nil
	}
	if err = db.QueryRow(`PRAGMA user_version`).Scan(&version); err != nil {
		return err
	}
	if err = db.QueryRow(`SELECT count(*) FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'`).Scan(&count); err != nil {
		return err
	}
	if application != 0 || version != 0 || count != 0 {
		return errors.New("the selected SQLite file belongs to another application; it was not modified")
	}
	return nil
}
