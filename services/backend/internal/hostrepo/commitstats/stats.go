// Package commitstats memoizes per-commit change statistics.
//
// `git log --numstat` has to diff every commit it lists, which dominated the
// backend's CPU: the Git surface re-reads the same recent history on every
// overview poll, and the result for a given commit object can never change.
// The history listing therefore runs without --numstat, and only commits whose
// statistics were never computed are diffed, once, in one batched process.
package commitstats

import (
	"context"
	"strconv"
	"strings"
	"sync"
)

// Stat is the size of one commit's change relative to its first parent.
type Stat struct {
	Files     int
	Additions int
	Deletions int
}

// Loader computes statistics for the requested commits with one Git process.
type Loader func(ctx context.Context, shas []string) (map[string]Stat, error)

const (
	// maxEntries bounds memory: an entry is a few dozen bytes, and the cache is
	// dropped whole rather than tracking recency because every entry is cheap to
	// recompute in a batch.
	maxEntries = 50000
	// batchSize keeps one Git command line comfortably below argv limits.
	batchSize = 200

	// FieldSeparator and RecordSeparator frame the loader's `git log` output.
	FieldSeparator  = "\x1f"
	RecordSeparator = "\x1e"
)

var (
	mu    sync.Mutex
	cache = map[string]Stat{}
)

func key(root, sha string) string { return root + "\x00" + sha }

// Resolve returns statistics for every sha it can obtain. Cached commits cost
// nothing; the rest are loaded in batches. A commit the loader cannot report
// is simply absent from the result.
func Resolve(ctx context.Context, root string, shas []string, load Loader) map[string]Stat {
	result := make(map[string]Stat, len(shas))
	var missing []string
	mu.Lock()
	for _, sha := range shas {
		if stat, ok := cache[key(root, sha)]; ok {
			result[sha] = stat
		} else {
			missing = append(missing, sha)
		}
	}
	mu.Unlock()
	for len(missing) > 0 {
		size := min(batchSize, len(missing))
		loaded, err := load(ctx, missing[:size])
		missing = missing[size:]
		if err != nil {
			continue
		}
		mu.Lock()
		if len(cache)+len(loaded) > maxEntries {
			cache = map[string]Stat{}
		}
		for sha, stat := range loaded {
			cache[key(root, sha)] = stat
			result[sha] = stat
		}
		mu.Unlock()
	}
	return result
}

// Parse reads the output of
// `git log --no-walk --numstat --format=<RS>%H<FS>`; a commit with no
// changed file still gets a zero entry so it is not recomputed.
func Parse(output string) map[string]Stat {
	stats := map[string]Stat{}
	for record := range strings.SplitSeq(output, RecordSeparator) {
		sha, body, found := strings.Cut(record, FieldSeparator)
		if !found {
			continue
		}
		stat := Stat{}
		for line := range strings.SplitSeq(body, "\n") {
			parts := strings.SplitN(strings.TrimSpace(line), "\t", 3)
			if len(parts) != 3 {
				continue
			}
			stat.Files++
			if value, err := strconv.Atoi(parts[0]); err == nil {
				stat.Additions += value
			}
			if value, err := strconv.Atoi(parts[1]); err == nil {
				stat.Deletions += value
			}
		}
		stats[strings.TrimSpace(sha)] = stat
	}
	return stats
}

// Reset empties the cache; tests use it to observe cold behaviour.
func Reset() {
	mu.Lock()
	cache = map[string]Stat{}
	mu.Unlock()
}
