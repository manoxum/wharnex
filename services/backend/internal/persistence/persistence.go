// Package persistence selects the application's durable SQL backend.
package persistence

import (
	"context"
	"database/sql"
	"errors"
	_ "github.com/jackc/pgx/v5/stdlib"
	"kernl.local/harness/backend/internal/persistence/sqlitecompat"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
)

func IsSQLite(address string) bool { return strings.HasPrefix(address, "sqlite:") }
func SQLiteURL(path string) string {
	return "sqlite:" + (&url.URL{Path: filepath.ToSlash(path)}).EscapedPath()
}
func SQLitePath(address string) (string, error) {
	u, err := url.Parse(address)
	if err != nil || u.Scheme != "sqlite" || u.Host != "" || u.RawQuery != "" || u.Fragment != "" || u.User != nil {
		return "", errors.New("use a local absolute sqlite: file path without URL options")
	}
	path := u.Path
	if u.Opaque != "" {
		path, err = url.PathUnescape(u.Opaque)
		if err != nil {
			return "", err
		}
	}
	if runtime.GOOS == "windows" && len(path) > 3 && path[0] == '/' && path[2] == ':' {
		path = path[1:]
	}
	if !filepath.IsAbs(path) || strings.HasPrefix(path, `\\`) {
		return "", errors.New("SQLite requires an absolute local file path")
	}
	return filepath.Clean(path), nil
}

func Open(address string) (*sql.DB, error) { return open(address, sqlitecompat.DriverName) }
func OpenNative(address string) (*sql.DB, error) {
	if !IsSQLite(address) {
		return nil, errors.New("native SQL requires a local SQLite connection")
	}
	return open(address, sqlitecompat.NativeDriverName)
}
func open(address, driverName string) (*sql.DB, error) {
	if !IsSQLite(address) {
		db, err := sql.Open("pgx", address)
		if err != nil {
			return nil, errors.New("invalid application database configuration")
		}
		return db, nil
	}
	path, err := SQLitePath(address)
	if err != nil {
		return nil, err
	}
	if err = os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, err
	}
	if info, err := os.Lstat(path); err == nil && (!info.Mode().IsRegular() || info.Mode()&os.ModeSymlink != 0) {
		return nil, errors.New("SQLite database must be a regular file")
	}
	if _, err = os.Lstat(path); os.IsNotExist(err) {
		for _, marker := range []string{path + ".initialized", path + ".migration.json"} {
			if _, err = os.Lstat(marker); err == nil {
				return nil, errors.New("the established SQLite database file is missing; restore it instead of creating an empty replacement")
			}
		}
	}
	if err = validateFile(path); err != nil {
		return nil, err
	}
	file, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		return nil, err
	}
	if err = file.Close(); err != nil {
		return nil, err
	}
	if err = os.Chmod(path, 0600); err != nil {
		return nil, err
	}
	u := url.URL{Scheme: "file", Path: filepath.ToSlash(path)}
	q := url.Values{"_txlock": {"immediate"}, "_pragma": {"journal_mode(WAL)", "synchronous(FULL)", "foreign_keys(ON)", "busy_timeout(10000)", "case_sensitive_like(ON)"}}
	u.RawQuery = q.Encode()
	return sql.Open(driverName, u.String())
}

func OpenReady(ctx context.Context, address string) (*sql.DB, error) {
	db, err := Open(address)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(8)
	db.SetMaxIdleConns(4)
	if err = db.PingContext(ctx); err != nil {
		db.Close()
		return nil, errors.New("application database is unavailable; its existing data was preserved")
	}
	return db, nil
}
