// wharnex-db migrates an offline application database without changing its source.
package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"kernl.local/harness/backend/internal/persistence/maintenance"
	"os"
	"path/filepath"
	"time"
)

func main() {
	direction := flag.String("direction", "postgres-to-sqlite", "postgres-to-sqlite or sqlite-to-postgres")
	file := flag.String("sqlite-file", "", "absolute SQLite database path")
	backup := flag.String("backup-sqlite", "", "create a consistent SQLite backup at this new absolute path")
	reset := flag.Bool("reset-sqlite", false, "reset local SQLite records; requires WHARNEX_RESET_CONFIRM=RESET WHARNEX")
	flag.Parse()
	if *file == "" || !filepath.IsAbs(*file) {
		fmt.Fprintln(os.Stderr, "Provide -sqlite-file. Set WHARNEX_MIGRATION_DATABASE_URL privately to the PostgreSQL source/empty rollback destination. Stop application backends first.")
		os.Exit(2)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()
	if *backup != "" || *reset {
		var err error
		if *backup != "" && *reset {
			err = fmt.Errorf("choose backup or reset, not both")
		} else if *backup != "" {
			if !filepath.IsAbs(*backup) {
				err = fmt.Errorf("backup path must be absolute")
			} else {
				err = maintenance.Backup(ctx, *file, *backup)
			}
		} else if os.Getenv("WHARNEX_RESET_CONFIRM") != "RESET WHARNEX" {
			err = fmt.Errorf("explicit reset confirmation is required")
		} else {
			err = maintenance.Reset(ctx, *file)
		}
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		fmt.Fprintln(os.Stdout, "SQLite operation completed.")
		return
	}
	address := os.Getenv("WHARNEX_MIGRATION_DATABASE_URL")
	if address == "" && *direction == "postgres-to-sqlite" {
		address = os.Getenv("HARNESS_DATABASE_URL")
	}
	report, err := run(ctx, *direction, *file, address)
	if err != nil {
		fmt.Fprintln(os.Stderr, "Database migration refused:", err)
		os.Exit(1)
	}
	if err = json.NewEncoder(os.Stdout).Encode(report); err != nil {
		fmt.Fprintln(os.Stderr, "Migration completed, but its report could not be written.")
		os.Exit(1)
	}
}
