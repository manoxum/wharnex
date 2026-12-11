package dockercompose

import (
	"fmt"
	"os"
	"strings"
	"sync"
	"time"
)

const maxRememberedProjects = 256

// ServicesCache remembers the configured services of each Compose project.
//
// The Docker panel refreshes every few seconds and asked `docker compose config --services` again for every project
// on the host each time: a whole CLI start and model resolution per project per refresh. The answer only changes when
// a Compose or environment file changes, so it is reused while those files keep their size and modification time.
// Files a Compose model pulls in indirectly (include, extends, env_file) are not known here, hence the age limit.
type ServicesCache struct {
	mu      sync.Mutex
	maxAge  time.Duration
	now     func() time.Time
	entries map[string]*servicesEntry
}

type servicesEntry struct {
	mu          sync.Mutex
	fingerprint string
	loadedAt    time.Time
	loaded      bool
	services    []string
	err         error
}

func NewServicesCache(maxAge time.Duration) *ServicesCache {
	return &ServicesCache{maxAge: maxAge, now: time.Now, entries: make(map[string]*servicesEntry)}
}

// Services answers from memory, or calls load once per project at a time. A failure is remembered like an answer:
// a project whose files do not resolve would otherwise be resolved again on every refresh.
func (c *ServicesCache) Services(args, files []string, load func() ([]string, error)) ([]string, error) {
	entry := c.entry(strings.Join(args, "\x00"))
	entry.mu.Lock()
	defer entry.mu.Unlock()
	fingerprint := fingerprintFiles(files)
	if !entry.loaded || entry.fingerprint != fingerprint || c.now().Sub(entry.loadedAt) >= c.maxAge {
		entry.services, entry.err = load()
		entry.fingerprint, entry.loadedAt, entry.loaded = fingerprint, c.now(), true
	}
	return append([]string(nil), entry.services...), entry.err
}

func (c *ServicesCache) entry(key string) *servicesEntry {
	c.mu.Lock()
	defer c.mu.Unlock()
	entry, found := c.entries[key]
	if !found {
		if len(c.entries) >= maxRememberedProjects {
			c.entries = make(map[string]*servicesEntry)
		}
		entry = &servicesEntry{}
		c.entries[key] = entry
	}
	return entry
}

func fingerprintFiles(files []string) string {
	var builder strings.Builder
	for _, file := range files {
		info, err := os.Stat(file)
		if err != nil {
			fmt.Fprintf(&builder, "%s\x00missing\x00", file)
			continue
		}
		fmt.Fprintf(&builder, "%s\x00%d\x00%d\x00", file, info.Size(), info.ModTime().UnixNano())
	}
	return builder.String()
}
