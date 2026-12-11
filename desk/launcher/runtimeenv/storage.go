package runtimeenv

import (
	"encoding/json"
	"net/url"
	"os"
	"path/filepath"
	"strings"
)

// DatabaseEngine keeps an old native cluster authoritative until explicit migration.
func DatabaseEngine(data string, values map[string]string) string {
	selected := strings.TrimSpace(values["WHARNEX_DATABASE_ENGINE"])
	if selected == "postgres" {
		return selected
	}
	if MigrationSelected(filepath.Join(data, "state", "wharnex.sqlite")) {
		return "sqlite"
	}
	if _, err := os.Stat(filepath.Join(data, "postgres", "PG_VERSION")); err == nil {
		return "postgres"
	}
	return "sqlite"
}
func MigrationSelected(file string) bool {
	if _, err := os.Stat(file + ".initialized"); err == nil {
		return true
	}
	raw, err := os.ReadFile(file + ".migration.json")
	if err != nil || len(raw) > 128*1024 {
		return false
	}
	var receipt struct {
		Version  int  `json:"version"`
		Verified bool `json:"verified"`
	}
	return json.Unmarshal(raw, &receipt) == nil && receipt.Version == 1 && receipt.Verified
}
func DatabaseURL(data string, values map[string]string) string {
	if DatabaseEngine(data, values) == "postgres" {
		address := url.URL{Scheme: "postgres", Host: "127.0.0.1:" + values["WHARNEX_PORT_POSTGRES"], Path: "/wharness", User: url.UserPassword("wharness", values["WHARNESS_DATABASE_PASSWORD"]), RawQuery: "sslmode=disable"}
		return address.String()
	}
	return "sqlite:" + (&url.URL{Path: filepath.ToSlash(filepath.Join(data, "state", "wharnex.sqlite"))}).EscapedPath()
}
