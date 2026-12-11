package exchangequeue

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strconv"
	"sync"
	"time"

	"kernl.local/harness/backend/internal/uitesting/exchange"
)

const (
	exchangeTTL  = time.Hour
	maxExchanges = 512
)

type Record struct {
	Manifest exchange.Manifest    `json:"manifest"`
	Rules    exchange.ActionRules `json:"rules"`
	// Guide binds a guide answer to the captures and elements it was sent.
	Guide *exchange.GuideBinding `json:"guide,omitempty"`
	// Screenshots is the binding of a v1 guide request issued before Guide existed.
	Screenshots []string  `json:"screenshots,omitempty"`
	IssuedAt    time.Time `json:"issued_at"`
}

// Store remembers each issued request until its answer arrives, so
// an answer is validated against what was really asked. Records are also
// written to disk: a backend deploy in the middle of a run must not orphan the
// iteration whose answer is still on its way.
type Store struct {
	mu    sync.Mutex
	dir   string
	items map[string]Record
}

func New(dir string) *Store {
	return &Store{dir: dir, items: map[string]Record{}}
}

func Key(taskID, kind string, sequence int) string {
	return taskID + "_" + kind + "_" + strconv.Itoa(sequence)
}

func (p *Store) Put(manifest exchange.Manifest, rules exchange.ActionRules, guide *exchange.GuideBinding) {
	kind := "guide"
	if manifest.Task == exchange.StepTask {
		kind = "step"
	}
	item := Record{Manifest: manifest, Rules: rules, Guide: guide, IssuedAt: time.Now()}
	key := Key(manifest.TaskID, kind, manifest.Sequence)
	p.mu.Lock()
	defer p.mu.Unlock()
	p.prune(item.IssuedAt)
	p.items[key] = item
	if p.dir != "" && os.MkdirAll(p.dir, 0o700) == nil {
		if raw, err := json.Marshal(item); err == nil {
			_ = os.WriteFile(filepath.Join(p.dir, key+".json"), raw, 0o600)
		}
	}
}

func (p *Store) Take(key string) (Record, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	item, ok := p.items[key]
	delete(p.items, key)
	if p.dir != "" {
		path := filepath.Join(p.dir, key+".json")
		if !ok {
			if raw, err := os.ReadFile(path); err == nil && json.Unmarshal(raw, &item) == nil && time.Since(item.IssuedAt) <= exchangeTTL {
				ok = true
			}
		}
		_ = os.Remove(path)
	}
	return item, ok
}

// GuideBinding is what a guide answer is validated against, including for a
// v1 request persisted before the binding carried frames.
func (item Record) GuideBinding() exchange.GuideBinding {
	if item.Guide != nil {
		return *item.Guide
	}
	return exchange.GuideBinding{Screenshots: item.Screenshots}
}

func (p *Store) prune(now time.Time) {
	for key, item := range p.items {
		if now.Sub(item.IssuedAt) > exchangeTTL || len(p.items) >= maxExchanges {
			delete(p.items, key)
			if p.dir != "" {
				_ = os.Remove(filepath.Join(p.dir, key+".json"))
			}
		}
	}
}
