package worktreestats

import (
	"bytes"
	"io"
	"os"
	"path/filepath"
	"sync"
)

// Untracked files are counted in-process instead of with one
// `git diff --no-index --numstat /dev/null <path>` child per file. A project
// with a few hundred untracked build files used to spawn that many Git
// processes, each re-reading every byte, on every Git overview. The counting
// rules mirror Git's own numstat for a new file:
//   - a file whose first 8000 bytes contain NUL, or that exceeds Git's default
//     core.bigFileThreshold, is binary and contributes no line counts;
//   - a symbolic link is one line (its target text, without a newline);
//   - otherwise every newline is a line, plus a final unterminated line.
const (
	binarySniffBytes = 8000
	bigFileThreshold = 512 << 20
	maxCachedRoots   = 32
)

type untrackedKey struct {
	size     int64
	modified int64
	mode     os.FileMode
}

type untrackedEntry struct {
	key  untrackedKey
	stat Stat
}

// untrackedCache keeps the last count per path, keyed by size, mtime and mode,
// so an unchanged untracked file costs one lstat on later overviews. Each Read
// replaces a root's map with only the paths it saw, so deleted or newly
// ignored files never accumulate.
type untrackedCache struct {
	mu    sync.Mutex
	roots map[string]map[string]untrackedEntry
}

var untrackedCounts = &untrackedCache{roots: map[string]map[string]untrackedEntry{}}

func (c *untrackedCache) previous(root string) map[string]untrackedEntry {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.roots[root]
}

func (c *untrackedCache) store(root string, entries map[string]untrackedEntry) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if _, known := c.roots[root]; !known && len(c.roots) >= maxCachedRoots {
		for evicted := range c.roots {
			delete(c.roots, evicted)
			break
		}
	}
	c.roots[root] = entries
}

// countUntracked adds one Stat per countable untracked path to stats.
func countUntracked(root string, paths []string, stats map[string]Stat) {
	previous := untrackedCounts.previous(root)
	current := make(map[string]untrackedEntry, len(paths))
	for _, path := range paths {
		info, err := os.Lstat(filepath.Join(root, filepath.FromSlash(path)))
		if err != nil || info.IsDir() {
			continue
		}
		key := untrackedKey{size: info.Size(), modified: info.ModTime().UnixNano(), mode: info.Mode()}
		entry, cached := previous[path]
		if !cached || entry.key != key {
			stat, ok := countFile(filepath.Join(root, filepath.FromSlash(path)), info)
			if !ok {
				continue
			}
			entry = untrackedEntry{key: key, stat: stat}
		}
		current[path] = entry
		existing := stats[path]
		existing.Additions += entry.stat.Additions
		stats[path] = existing
	}
	untrackedCounts.store(root, current)
}

func countFile(path string, info os.FileInfo) (Stat, bool) {
	if info.Mode()&os.ModeSymlink != 0 {
		return Stat{Additions: 1}, true
	}
	if !info.Mode().IsRegular() {
		return Stat{}, false
	}
	if info.Size() > bigFileThreshold {
		return Stat{}, true
	}
	file, err := os.Open(path)
	if err != nil {
		return Stat{}, false
	}
	defer file.Close()
	lines, binary, err := countLines(file)
	if err != nil {
		return Stat{}, false
	}
	if binary {
		return Stat{}, true
	}
	return Stat{Additions: lines}, true
}

// countLines streams r once, reporting Git's line count or that it is binary.
func countLines(r io.Reader) (lines int, binary bool, err error) {
	buffer := make([]byte, 64<<10)
	var read int64
	last := byte('\n')
	for {
		n, readErr := r.Read(buffer)
		if n > 0 {
			chunk := buffer[:n]
			if read < binarySniffBytes {
				sniff := chunk
				if remaining := binarySniffBytes - read; int64(len(sniff)) > remaining {
					sniff = sniff[:remaining]
				}
				if bytes.IndexByte(sniff, 0) >= 0 {
					return 0, true, nil
				}
			}
			read += int64(n)
			lines += bytes.Count(chunk, []byte{'\n'})
			last = chunk[n-1]
		}
		if readErr == io.EOF {
			break
		}
		if readErr != nil {
			return 0, false, readErr
		}
	}
	if read > 0 && last != '\n' {
		lines++
	}
	return lines, false, nil
}
