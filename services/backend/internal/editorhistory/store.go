// Package editorhistory stores local versions of explicitly saved editor files.
package editorhistory

import (
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"sync"
	"time"
)

const DefaultRetentionDays = 30
const MaxRetentionDays = 3650
const pageSize = 100

var revisionName = regexp.MustCompile(`^([0-9]{20})-([0-9a-f]{64})\.gz$`)

type Store struct {
	root string
	mu   sync.Mutex
	now  func() time.Time
}

type Version struct {
	ID      string    `json:"id"`
	SavedAt time.Time `json:"saved_at"`
}

type Page struct {
	Versions []Version `json:"versions"`
	Next     string    `json:"next,omitempty"`
}

type Snapshot struct {
	Content string
	SHA256  string
}

func New(root string) *Store {
	return &Store{root: root, now: time.Now}
}

func (s *Store) directory(project, path string) string {
	key := sha256.Sum256([]byte(project + "\x00" + path))
	return filepath.Join(s.root, fmt.Sprintf("%x", key))
}

func (s *Store) Record(project, path string, snapshots ...Snapshot) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	dir := s.directory(project, path)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	var lastSHA string
	var lastTime int64
	for index := len(entries) - 1; index >= 0; index-- {
		if timestamp, sha, ok := parseRevision(entries[index].Name()); ok && entries[index].Type().IsRegular() {
			lastTime, lastSHA = timestamp, sha
			break
		}
	}
	for _, snapshot := range snapshots {
		if snapshot.SHA256 == "" || snapshot.SHA256 == lastSHA {
			continue
		}
		if decoded, err := hex.DecodeString(snapshot.SHA256); err != nil || len(decoded) != sha256.Size {
			return errors.New("invalid editor history checksum")
		}
		lastTime = max(s.now().UnixNano(), lastTime+1)
		name := fmt.Sprintf("%020d-%s.gz", lastTime, snapshot.SHA256)
		if err := writeAtomic(filepath.Join(dir, name), func(w io.Writer) error {
			compressed := gzip.NewWriter(w)
			_, writeErr := io.WriteString(compressed, snapshot.Content)
			return errors.Join(writeErr, compressed.Close())
		}); err != nil {
			return err
		}
		lastSHA = snapshot.SHA256
	}
	return nil
}

func (s *Store) List(project, path, before string) (Page, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if before != "" && !revisionName.MatchString(before) {
		return Page{}, errors.New("invalid editor history cursor")
	}
	cutoff, err := s.cutoff()
	if err != nil {
		return Page{}, err
	}
	dir := s.directory(project, path)
	entries, err := os.ReadDir(dir)
	page := Page{Versions: []Version{}}
	if os.IsNotExist(err) {
		return page, nil
	}
	if err != nil {
		return Page{}, err
	}
	for index := len(entries) - 1; index >= 0; index-- {
		name := entries[index].Name()
		timestamp, _, ok := parseRevision(name)
		if !ok || !entries[index].Type().IsRegular() || timestamp < cutoff || (before != "" && name >= before) {
			continue
		}
		if len(page.Versions) == pageSize {
			page.Next = page.Versions[pageSize-1].ID
			break
		}
		page.Versions = append(page.Versions, Version{ID: name, SavedAt: time.Unix(0, timestamp).UTC()})
	}
	return page, nil
}

func (s *Store) Read(project, path, id string, maxBytes int64) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	timestamp, _, ok := parseRevision(id)
	if !ok {
		return "", errors.New("invalid editor history version")
	}
	cutoff, err := s.cutoff()
	if err != nil {
		return "", err
	}
	if timestamp < cutoff {
		return "", os.ErrNotExist
	}
	file, err := os.Open(filepath.Join(s.directory(project, path), id))
	if err != nil {
		return "", err
	}
	defer file.Close()
	compressed, err := gzip.NewReader(file)
	if err != nil {
		return "", err
	}
	defer compressed.Close()
	content, err := io.ReadAll(io.LimitReader(compressed, maxBytes+1))
	if int64(len(content)) > maxBytes {
		return "", errors.New("editor history version exceeds editor limit")
	}
	return string(content), err
}

func parseRevision(name string) (int64, string, bool) {
	parts := revisionName.FindStringSubmatch(name)
	if parts == nil {
		return 0, "", false
	}
	timestamp, err := strconv.ParseInt(parts[1], 10, 64)
	return timestamp, parts[2], err == nil
}

func writeAtomic(path string, write func(io.Writer) error) error {
	file, err := os.CreateTemp(filepath.Dir(path), ".editor-history-*")
	if err != nil {
		return err
	}
	defer os.Remove(file.Name())
	if err := errors.Join(write(file), file.Close()); err != nil {
		return err
	}
	return os.Rename(file.Name(), path)
}
