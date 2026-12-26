package hostrepo

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"sync"
	"time"
)

// Readings keeps the last history and line counts read from each repository
// and reuses them while a signature taken for the current request proves that
// nothing they depend on has changed. Windows reread an unchanged repository
// far more often than it changes, and these are the reads that walk history
// and compare files. The zero value is ready to use.
type Readings struct {
	history memo[History]
	stats   memo[map[string]DiffStat]
}

// History is everything the project surface shows that is derived from refs.
type History struct {
	Branches []Branch
	Tags     []Tag
	Commits  []Commit
}

const (
	historyLimit = 50
	maxReadings  = 128
	// statsLifetime bounds a line count whose file was replaced by another of
	// the same size and modification time, which no stamp can tell apart.
	statsLifetime = 5 * time.Minute
	// settledAfter is how old a modification must be before its timestamp can
	// be trusted to differ from that of a later write.
	settledAfter = 100 * time.Millisecond
)

// History reads branches, the newest tags and the newest commits. A part that
// cannot be read is left empty, and the reading is then not reused.
func (r *Readings) History(ctx context.Context, topology Topology) History {
	signature, signed := historySignature(ctx, topology)
	if signed {
		if value, ok := r.history.get(topology.Root, signature); ok {
			return value.clone()
		}
	}
	var value History
	var branchErr, tagErr, logErr error
	value.Branches, branchErr = Branches(ctx, topology.Root)
	value.Tags, tagErr = Tags(ctx, topology.Root, historyLimit)
	value.Commits, logErr = Log(ctx, topology.Root, historyLimit)
	if !signed || branchErr != nil || tagErr != nil || logErr != nil {
		return value
	}
	// A ref that moved during the reads would file the new state under the old
	// signature, to be served again if the ref ever moved back.
	if after, ok := historySignature(ctx, topology); ok && after == signature {
		r.history.put(topology.Root, signature, 0, value.clone())
	}
	return value
}

func (h History) clone() History {
	return History{Branches: slices.Clone(h.Branches), Tags: slices.Clone(h.Tags), Commits: slices.Clone(h.Commits)}
}

func historySignature(ctx context.Context, topology Topology) ([32]byte, bool) {
	refs, err := RefsSignature(ctx, topology.Root)
	if err != nil {
		return [32]byte{}, false
	}
	head, err := os.ReadFile(filepath.Join(topology.GitDir, "HEAD"))
	if err != nil {
		return [32]byte{}, false
	}
	return digest(refs, string(head), topology.HeadSHA), true
}

// WorktreeStats is the package function of the same name for the given state.
func (r *Readings) WorktreeStats(ctx context.Context, topology Topology, working WorkingState) map[string]DiffStat {
	files, newest := working.fileStamps(topology.Root)
	signature := digest(topology.HeadSHA, working.Signature, files)
	if value, ok := r.stats.get(topology.Root, signature); ok {
		return maps.Clone(value)
	}
	value := WorktreeStats(ctx, topology.Root)
	if after, _ := working.fileStamps(topology.Root); maps.Equal(files, after) && time.Since(newest) > settledAfter && ctx.Err() == nil {
		r.stats.put(topology.Root, signature, statsLifetime, maps.Clone(value))
	}
	return value
}

type fileStamp struct {
	Size     int64
	Modified int64
	Mode     os.FileMode
}

// fileStamps describes every changed file and reports the newest modification.
func (w WorkingState) fileStamps(root string) (map[string]fileStamp, time.Time) {
	files := make(map[string]fileStamp, len(w.Statuses))
	var newest time.Time
	for path := range w.Statuses {
		info, err := os.Lstat(filepath.Join(root, filepath.FromSlash(path)))
		if err != nil {
			files[path] = fileStamp{}
			continue
		}
		files[path] = fileStamp{Size: info.Size(), Modified: info.ModTime().UnixNano(), Mode: info.Mode()}
		if info.ModTime().After(newest) {
			newest = info.ModTime()
		}
	}
	return files, newest
}

// ContentSignature fingerprints the uncommitted state including edits to files
// that were already changed, which Git status alone does not reveal.
func (w WorkingState) ContentSignature(root string) [32]byte {
	files, _ := w.fileStamps(root)
	return digest(w.Signature, files)
}

// digest hashes values whose JSON form is deterministic: maps are sorted.
func digest(values ...any) [32]byte {
	payload, err := json.Marshal(values)
	if err != nil {
		panic("hostrepo: unsignable value: " + err.Error())
	}
	return sha256.Sum256(payload)
}

// memo holds the latest value of each repository, for a bounded number of them.
type memo[V any] struct {
	mu      sync.Mutex
	entries map[string]memoEntry[V]
}

type memoEntry[V any] struct {
	signature [32]byte
	expires   time.Time // zero: valid while the signature is
	used      time.Time
	value     V
}

func (m *memo[V]) get(root string, signature [32]byte) (V, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	entry, ok := m.entries[root]
	if !ok || entry.signature != signature || (!entry.expires.IsZero() && time.Now().After(entry.expires)) {
		var none V
		return none, false
	}
	entry.used = time.Now()
	m.entries[root] = entry
	return entry.value, true
}

func (m *memo[V]) put(root string, signature [32]byte, lifetime time.Duration, value V) {
	m.mu.Lock()
	defer m.mu.Unlock()
	now := time.Now()
	entry := memoEntry[V]{signature: signature, used: now, value: value}
	if lifetime > 0 {
		entry.expires = now.Add(lifetime)
	}
	if m.entries == nil {
		m.entries = make(map[string]memoEntry[V])
	}
	if _, ok := m.entries[root]; !ok && len(m.entries) >= maxReadings {
		oldest := ""
		for candidate, held := range m.entries {
			if oldest == "" || held.used.Before(m.entries[oldest].used) {
				oldest = candidate
			}
		}
		delete(m.entries, oldest)
	}
	m.entries[root] = entry
}
