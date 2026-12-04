// Package scanload reads the scan view of every stored session at startup.
//
// The scan view (harness_sessions.slim) of a long-lived installation is
// hundreds of megabytes of JSON: ~300 MB for ~2k sessions on 2026-12-04.
// One connection decompressing and one goroutine decoding it took 8–10 s,
// and the backend served nothing meanwhile. The read is now split across
// parallel connections and decoders (about 3.5 s on the same data), and a
// replacement backend takes it while the previous one is still serving (see
// Snapshot): after the handover it reads only rows written since, so the
// interval without a backend no longer depends on how much history exists.
package scanload

import (
	"context"
	"database/sql"
	"fmt"
	"runtime"
	"sync"
	"time"
)

// Partitions is how many connections read the scan view at once. Measured on
// 12 cores: 1 → 10.2 s, 4 → 4.7 s, 8 → 3.5 s, 12 → 4.1 s.
const Partitions = 8

// DeltaMargin widens a snapshot's delta read. A row is stamped with its
// writing transaction's start time, so a write that began shortly before the
// snapshot but committed after it carries an earlier stamp than the snapshot.
const DeltaMargin = time.Minute

// Row is one session's stored scan view.
type Row struct {
	ID      string
	Absent  bool // the stored scan view is missing and Payload is the server-side projection
	Payload []byte
}

// Read returns every row's scan view, or only rows written at or after since
// when since is non-zero. projection derives a missing view from the payload.
func Read(ctx context.Context, db *sql.DB, projection string, since time.Time) ([]Row, error) {
	query := `SELECT id, slim IS NULL, COALESCE(slim, ` + projection + `) FROM harness_sessions WHERE abs(hashtext(id)) % $1 = $2`
	args := func(part int) []any { return []any{Partitions, part} }
	if !since.IsZero() {
		query += ` AND updated_at >= $3`
		args = func(part int) []any { return []any{Partitions, part, since} }
	}
	results := make([][]Row, Partitions)
	errs := make([]error, Partitions)
	var wg sync.WaitGroup
	for part := 0; part < Partitions; part++ {
		wg.Add(1)
		go func(part int) {
			defer wg.Done()
			results[part], errs[part] = readPart(ctx, db, query, args(part))
		}(part)
	}
	wg.Wait()
	var rows []Row
	for part, err := range errs {
		if err != nil {
			return nil, err
		}
		rows = append(rows, results[part]...)
	}
	return rows, nil
}

func readPart(ctx context.Context, db *sql.DB, query string, args []any) ([]Row, error) {
	result, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("read session scan view: %w", err)
	}
	defer result.Close()
	var rows []Row
	for result.Next() {
		var row Row
		if err := result.Scan(&row.ID, &row.Absent, &row.Payload); err != nil {
			return nil, fmt.Errorf("scan session scan view: %w", err)
		}
		rows = append(rows, row)
	}
	return rows, result.Err()
}

// IDs returns the identity of every stored session, to drop sessions a
// snapshot still holds after they were deleted.
func IDs(ctx context.Context, db *sql.DB) (map[string]struct{}, error) {
	result, err := db.QueryContext(ctx, `SELECT id FROM harness_sessions`)
	if err != nil {
		return nil, fmt.Errorf("list session ids: %w", err)
	}
	defer result.Close()
	ids := make(map[string]struct{}, 2048)
	for result.Next() {
		var id string
		if err := result.Scan(&id); err != nil {
			return nil, fmt.Errorf("scan session id: %w", err)
		}
		ids[id] = struct{}{}
	}
	return ids, result.Err()
}

// Decode runs decode over rows on every core, preserving row order.
func Decode[T any](rows []Row, decode func(Row) (T, error)) ([]T, error) {
	values := make([]T, len(rows))
	errs := make([]error, len(rows))
	workers := runtime.GOMAXPROCS(0)
	next := make(chan int)
	var wg sync.WaitGroup
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for index := range next {
				values[index], errs[index] = decode(rows[index])
			}
		}()
	}
	for index := range rows {
		next <- index
	}
	close(next)
	wg.Wait()
	for _, err := range errs {
		if err != nil {
			return nil, err
		}
	}
	return values, nil
}
