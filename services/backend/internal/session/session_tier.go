package session

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"time"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/session/residency"
	"kernl.local/harness/backend/internal/session/scanload"
)

// Session residency tiers for the PostgreSQL-backed store.
//
// The store used to keep every session ever created fully decoded in memory.
// A session carries its whole context manifest, one knowledge snapshot per
// request and one file-hash map per baseline, so a long-lived installation
// (1.5k sessions, ~1 GiB of JSON) held gigabytes of heap for chats nobody had
// opened in weeks. Every session now stays resident only as a slim scan view;
// a bounded, least-recently-used set is kept whole. Get and Update hydrate a
// slim entry from PostgreSQL on demand, so what they return is always the
// complete session, and a write can never persist a slim view over the
// durable record.
const (
	defaultHotSessionLimit = 24
	// Decoded maps cost substantially more than their serialized payload.
	// Reserve headroom for live execution rather than retaining 64 MiB of JSON.
	defaultHotSessionBytes = 16 << 20
)

// sessionTier adapts Store admission to the domain-owned LRU tracker. Store
// callers hold its write mutex while promotion and value demotion happen.
type sessionTier struct {
	enabled  bool
	maxItems int
	maxBytes int64
	cache    *residency.Cache
}

func newSessionTier(enabled bool) *sessionTier {
	t := &sessionTier{enabled: enabled, maxItems: defaultHotSessionLimit, maxBytes: defaultHotSessionBytes}
	if enabled {
		t.cache = residency.New(t.maxItems, t.maxBytes)
	}
	return t
}

func (t *sessionTier) isHot(id string) bool {
	return t == nil || t.cache.Hot(id)
}
func (t *sessionTier) promote(id string, bytes int64) []string {
	if t == nil || !t.enabled {
		return nil
	}
	t.cache.SetLimits(t.maxItems, t.maxBytes)
	return t.cache.Promote(id, bytes)
}
func (t *sessionTier) touch(id string) {
	if t != nil {
		t.cache.Touch(id)
	}
}
func (t *sessionTier) forget(id string) {
	if t != nil {
		t.cache.Forget(id)
	}
}
func (t *sessionTier) reset() {
	if t != nil {
		t.cache.Reset()
	}
}

// residentLocked returns id's whole session, hydrating it from PostgreSQL when
// only its slim view is resident. The caller holds s.mu for writing.
func (s *Store) residentLocked(id string) (domain.Session, error) {
	item, ok := s.items[id]
	if !ok {
		return domain.Session{}, ErrNotFound
	}
	if s.tier.isHot(id) {
		s.tier.touch(id)
		return item, nil
	}
	payload, err := s.postgresPayload(id)
	if err != nil {
		return domain.Session{}, err
	}
	full, err := decodePostgresSession(payload)
	if err != nil {
		return domain.Session{}, err
	}
	s.keepWholeLocked(full, int64(len(payload)))
	return full, nil
}

// keepWholeLocked admits fitting aggregates and demotes evictions or an
// oversized candidate to its slim view. The caller still owns the full value.
func (s *Store) keepWholeLocked(item domain.Session, bytes int64) {
	s.items[item.ID] = item
	for _, id := range s.tier.promote(item.ID, bytes) {
		if demoted, ok := s.items[id]; ok {
			s.items[id] = residency.Slim(demoted)
		}
	}
}

func (s *Store) postgresPayload(id string) ([]byte, error) {
	var payload []byte
	if err := s.db.QueryRow(`SELECT payload FROM harness_sessions WHERE id = $1`, id).Scan(&payload); err != nil {
		return nil, fmt.Errorf("hydrate session %s: %w", id, wrapPostgresError("load session", err))
	}
	return payload, nil
}

// postgresListSlim loads every session's slim view for startup residency.
//
// The slim view is stored beside the payload (`slim`, kept current by postgresPut), because deriving it from the
// payload means reading and decompressing every session's full record at each start — about 30 s for 1.4 GB of
// payloads. Rows written before the column existed fall back to the projection and are returned in `missing`
// so they can be backfilled once, in the background.
// ScanItem is one decoded scan view; Absent marks a stored view to backfill.
type ScanItem struct {
	Item   domain.Session
	Absent bool
}

// DecodeScanRow decodes one scan-view row (see scanload).
func DecodeScanRow(row scanload.Row) (ScanItem, error) {
	item, err := decodePostgresSession(row.Payload)
	return ScanItem{Item: residency.Slim(item), Absent: row.Absent}, err
}

// postgresListSlim adopts a handover snapshot (reading only what changed) or reads the scan view in parallel.
func (s *Store) postgresListSlim() (items []domain.Session, missing []domain.Session, err error) {
	var loaded []ScanItem
	if snapshot := scanload.Adopt[ScanItem](); snapshot != nil {
		loaded, err = snapshot.Refresh(context.Background(), s.db, residency.Projection, DecodeScanRow)
	} else {
		var rows []scanload.Row
		if rows, err = scanload.Read(context.Background(), s.db, residency.Projection, time.Time{}); err == nil {
			loaded, err = scanload.Decode(rows, DecodeScanRow)
		}
	}
	if err != nil {
		return nil, nil, wrapPostgresError("list sessions", err)
	}
	items = make([]domain.Session, 0, len(loaded))
	for _, value := range loaded {
		items = append(items, value.Item)
		if value.Absent {
			missing = append(missing, value.Item)
		}
	}
	return items, missing, nil
}

// slimPayload is the stored slim view of a session; it must stay in parity with residency.Projection.
func slimPayload(item domain.Session) ([]byte, error) {
	return json.Marshal(persistSession(residency.Slim(item)))
}

// backfillSlim stores the slim view of sessions that predate the column. It never overwrites a view a newer write
// already stored (`slim IS NULL`), so it cannot go stale against concurrent updates.
func (s *Store) backfillSlim(items []domain.Session) {
	started := time.Now()
	stored := 0
	for _, item := range items {
		payload, err := slimPayload(item)
		if err != nil {
			continue
		}
		result, err := s.db.Exec(`UPDATE harness_sessions SET slim = $2 WHERE id = $1 AND slim IS NULL`, item.ID, payload)
		if err != nil {
			log.Printf("session slim backfill stopped: %v", err)
			return
		}
		if count, _ := result.RowsAffected(); count > 0 {
			stored++
		}
	}
	log.Printf("session slim backfill: %d of %d sessions stored in %s", stored, len(items), time.Since(started).Round(time.Millisecond))
}

// postgresPut writes the whole session and reports the size of the stored
// payload, which is what the resident budget is measured in.
func (s *Store) postgresPut(item domain.Session) (int64, error) {
	payload, err := json.Marshal(persistSession(item))
	if err != nil {
		return 0, fmt.Errorf("encode session: %w", err)
	}
	slim, err := slimPayload(item)
	if err != nil {
		return 0, fmt.Errorf("encode slim session: %w", err)
	}
	_, err = s.db.Exec(`INSERT INTO harness_sessions (id, project_path, state, created_at, updated_at, payload, slim) VALUES ($1, $2, $3, $4, now(), $5, $6) ON CONFLICT (id) DO UPDATE SET project_path = EXCLUDED.project_path, state = EXCLUDED.state, created_at = EXCLUDED.created_at, updated_at = now(), payload = EXCLUDED.payload, slim = EXCLUDED.slim`, item.ID, item.ProjectPath, item.State, item.CreatedAt, payload, slim)
	return int64(len(payload)), wrapPostgresError("persist session", err)
}
