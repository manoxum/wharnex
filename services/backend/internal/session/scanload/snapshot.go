package scanload

import (
	"context"
	"database/sql"
	"fmt"
	"sync"
	"time"
)

// Snapshot is a scan view decoded by a backend that is waiting to replace the
// running one (runtime handover). It is read while the previous backend still
// serves and may still write, so it is only usable after Refresh, which runs
// once this process owns the database.
type Snapshot[T any] struct {
	At     time.Time // database time when the read began
	IDs    []string
	Values []T
}

// Take reads and decodes the whole scan view as of now.
func Take[T any](ctx context.Context, db *sql.DB, projection string, decode func(Row) (T, error)) (*Snapshot[T], error) {
	var at time.Time
	if err := db.QueryRowContext(ctx, `SELECT now()`).Scan(&at); err != nil {
		return nil, fmt.Errorf("read database time: %w", err)
	}
	rows, err := Read(ctx, db, projection, time.Time{})
	if err != nil {
		return nil, err
	}
	values, err := Decode(rows, decode)
	if err != nil {
		return nil, err
	}
	snapshot := &Snapshot[T]{At: at, IDs: make([]string, len(rows)), Values: values}
	for index, row := range rows {
		snapshot.IDs[index] = row.ID
	}
	return snapshot, nil
}

// Refresh returns the snapshot brought up to date: rows written since the
// snapshot (less DeltaMargin) replace or add values, and sessions deleted
// since are dropped. It reads only what changed, which after a handover is a
// handful of rows instead of the whole history.
func (s *Snapshot[T]) Refresh(ctx context.Context, db *sql.DB, projection string, decode func(Row) (T, error)) ([]T, error) {
	stored, err := IDs(ctx, db)
	if err != nil {
		return nil, err
	}
	changed, err := Read(ctx, db, projection, s.At.Add(-DeltaMargin))
	if err != nil {
		return nil, err
	}
	fresh, err := Decode(changed, decode)
	if err != nil {
		return nil, err
	}
	replaced := make(map[string]T, len(changed))
	for index, row := range changed {
		replaced[row.ID] = fresh[index]
	}
	values := make([]T, 0, len(stored))
	seen := make(map[string]struct{}, len(s.IDs))
	for index, id := range s.IDs {
		if _, ok := stored[id]; !ok {
			continue
		}
		seen[id] = struct{}{}
		if value, ok := replaced[id]; ok {
			values = append(values, value)
			continue
		}
		values = append(values, s.Values[index])
	}
	for index, row := range changed {
		if _, ok := seen[row.ID]; !ok {
			seen[row.ID] = struct{}{}
			values = append(values, fresh[index])
		}
	}
	// A session written by a transaction that outlived DeltaMargin is in
	// neither the snapshot nor the delta; read those few by identity.
	var unseen []string
	for id := range stored {
		if _, ok := seen[id]; !ok {
			unseen = append(unseen, id)
		}
	}
	if len(unseen) == 0 {
		return values, nil
	}
	late, err := readPart(ctx, db, `SELECT id, slim IS NULL, COALESCE(slim, `+projection+`) FROM harness_sessions WHERE id = ANY($1)`, []any{unseen})
	if err != nil {
		return nil, err
	}
	decoded, err := Decode(late, decode)
	if err != nil {
		return nil, err
	}
	return append(values, decoded...), nil
}

// The snapshot travels from the standby phase of main to the store
// constructor through one process-wide slot: a process hands over once.
var (
	stashMu sync.Mutex
	stashed any
)

// Stash keeps a snapshot for the store to adopt.
func Stash(snapshot any) {
	stashMu.Lock()
	stashed = snapshot
	stashMu.Unlock()
}

// Adopt returns the stashed snapshot of type *Snapshot[T] once, or nil.
func Adopt[T any]() *Snapshot[T] {
	stashMu.Lock()
	defer stashMu.Unlock()
	snapshot, _ := stashed.(*Snapshot[T])
	stashed = nil
	return snapshot
}
