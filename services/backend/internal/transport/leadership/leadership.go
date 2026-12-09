// Package leadership lets a replacement backend start beside the running one
// and take over the database without an interval in which two backends act.
//
// Two session-level PostgreSQL advisory locks mark the running backend:
//   - owner: held for the whole process lifetime; only its holder may run
//     startup recovery, background work or serve requests;
//   - serving: released by the owner as soon as it starts draining.
//
// A replacement that finds them held waits in standby (it may read, never
// write). Obtaining serving tells it the owner is leaving, so it can start
// accepting connections, which queue until it is ready; obtaining owner means
// the previous process has exited and it may start. Each lock is released by
// the database when the holding connection closes, so a crashed owner cannot
// strand its replacement.
package leadership

import (
	"context"
	"database/sql"
	"fmt"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/persistence/filelease"
	"time"
)

const (
	ownerKey   int64 = 0x57484e5801 // "WHNX" owner
	servingKey int64 = 0x57484e5802 // "WHNX" serving
	pollEvery        = 50 * time.Millisecond
	// handoverWait bounds how long a draining owner waits for a standby to
	// take the serving lock; one polls every pollEvery.
	handoverWait = 4 * pollEvery
	// listenSettle covers the standby binding its listener after the lock.
	listenSettle = 20 * time.Millisecond
)

// Hooks observe a standby. Both run at most once, on the caller's goroutine.
type Hooks struct {
	Standby  func() // another backend owns the runtime
	Handover func() // the owner started draining
}

// Lease is this process's ownership of the runtime.
type Lease struct {
	local *filelease.Lease
	db    *sql.DB
	conn  *sql.Conn
}

// Acquire returns once this process owns the runtime, waiting in standby while
// another backend does. It fails only when ctx ends or the database fails.
func Acquire(ctx context.Context, databaseURL string, hooks Hooks) (*Lease, error) {
	if persistence.IsSQLite(databaseURL) {
		path, err := persistence.SQLitePath(databaseURL)
		if err != nil {
			return nil, err
		}
		local, err := filelease.Acquire(ctx, path, hooks.Standby, hooks.Handover)
		if err != nil {
			return nil, err
		}
		return &Lease{local: local}, nil
	}
	db, err := sql.Open("pgx", databaseURL)
	if err != nil {
		return nil, fmt.Errorf("open runtime leadership connection: %w", err)
	}
	conn, err := db.Conn(ctx)
	if err != nil {
		db.Close()
		return nil, fmt.Errorf("connect runtime leadership: %w", err)
	}
	lease := &Lease{db: db, conn: conn}
	serving, owner, standby, handedOver := false, false, false, false
	for {
		if !serving {
			if serving, err = lease.try(ctx, servingKey); err != nil {
				lease.Release()
				return nil, err
			}
		}
		if serving {
			if owner, err = lease.try(ctx, ownerKey); err != nil {
				lease.Release()
				return nil, err
			}
			if owner {
				return lease, nil
			}
		}
		if !standby {
			standby = true
			if hooks.Standby != nil {
				hooks.Standby()
			}
		}
		// Also when this replacement arrives after the owner began draining.
		if serving && !handedOver {
			handedOver = true
			if hooks.Handover != nil {
				hooks.Handover()
			}
		}
		select {
		case <-ctx.Done():
			lease.Release()
			return nil, ctx.Err()
		case <-time.After(pollEvery):
		}
	}
}

func (l *Lease) try(ctx context.Context, key int64) (bool, error) {
	var held bool
	if err := l.conn.QueryRowContext(ctx, `SELECT pg_try_advisory_lock($1)`, key).Scan(&held); err != nil {
		return false, fmt.Errorf("runtime leadership: %w", err)
	}
	return held, nil
}

// Drain announces that this owner is leaving, so a standby replacement starts
// accepting connections while this process finishes its requests. It returns
// once a standby has taken the serving lock (it listens right after), or after
// handoverWait when there is none, so the caller can close its own listener
// without leaving a moment in which no backend accepts connections.
func (l *Lease) Drain(ctx context.Context) error {
	if l != nil && l.local != nil {
		return l.local.Drain(ctx)
	}
	if l == nil {
		return nil
	}
	if _, err := l.conn.ExecContext(ctx, `SELECT pg_advisory_unlock($1)`, servingKey); err != nil {
		return err
	}
	deadline := time.Now().Add(handoverWait)
	for time.Now().Before(deadline) {
		var taken bool
		if err := l.conn.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND granted
			AND classid = ($1::bigint >> 32)::oid AND objid = ($1::bigint & 4294967295)::oid AND objsubid = 1)`, servingKey).Scan(&taken); err != nil {
			return err
		}
		if taken {
			time.Sleep(listenSettle)
			return nil
		}
		time.Sleep(10 * time.Millisecond)
	}
	return nil
}

// Release gives up ownership; closing the connection releases both locks.
func (l *Lease) Release() {
	if l != nil && l.local != nil {
		l.local.Release()
		return
	}
	if l == nil {
		return
	}
	l.conn.Close()
	l.db.Close()
}
