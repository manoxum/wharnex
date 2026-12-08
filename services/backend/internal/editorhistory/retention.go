package editorhistory

import (
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

func (s *Store) RetentionDays() (int, error) {
	raw, err := os.ReadFile(filepath.Join(s.root, "retention-days"))
	if os.IsNotExist(err) {
		return DefaultRetentionDays, nil
	}
	if err != nil {
		return 0, err
	}
	days, err := strconv.Atoi(strings.TrimSpace(string(raw)))
	if err != nil || days < 1 || days > MaxRetentionDays {
		return 0, errors.New("invalid editor history retention settings")
	}
	return days, nil
}

func (s *Store) SetRetentionDays(days int) error {
	if days < 1 || days > MaxRetentionDays {
		return fmt.Errorf("editor history retention must be between 1 and %d days", MaxRetentionDays)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := os.MkdirAll(s.root, 0o700); err != nil {
		return err
	}
	return writeAtomic(filepath.Join(s.root, "retention-days"), func(w io.Writer) error {
		_, err := fmt.Fprintln(w, days)
		return err
	})
}

func (s *Store) cutoff() (int64, error) {
	days, err := s.RetentionDays()
	return s.now().Add(-time.Duration(days) * 24 * time.Hour).UnixNano(), err
}

func (s *Store) Sweep() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	cutoff, err := s.cutoff()
	if err != nil {
		return err
	}
	dirs, err := os.ReadDir(s.root)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	var cleanupErr error
	for _, dir := range dirs {
		if !dir.IsDir() || len(dir.Name()) != 64 {
			continue
		}
		path := filepath.Join(s.root, dir.Name())
		entries, err := os.ReadDir(path)
		if err != nil {
			cleanupErr = errors.Join(cleanupErr, err)
			continue
		}
		for _, entry := range entries {
			timestamp, _, ok := parseRevision(entry.Name())
			if ok && entry.Type().IsRegular() && timestamp < cutoff {
				cleanupErr = errors.Join(cleanupErr, os.Remove(filepath.Join(path, entry.Name())))
			}
		}
	}
	return cleanupErr
}
