// Package clisession moves native conversation history between isolated CLI profiles.
// It never copies account configuration or credentials.
package clisession

import (
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

var accountID = regexp.MustCompile(`^(default|account-[a-f0-9-]{36})$`)
var sessionID = regexp.MustCompile(`(?i)^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
var slug = regexp.MustCompile(`[^A-Za-z0-9]`)

func profile(engine, account string) string {
	if account == "default" {
		return "." + engine
	}
	return filepath.Join(".wharnex", engine, account)
}

// Transfer returns the native UUID, retaining only this conversation's files.
// An empty Codex id is the compatibility path for chats launched with resume --last.
func Transfer(home, engine, from, to, id, project string) (string, error) {
	if (engine != "codex" && engine != "claude") || !accountID.MatchString(from) || !accountID.MatchString(to) || from == to {
		return "", errors.New("invalid CLI account transfer")
	}
	if id != "" && !sessionID.MatchString(id) {
		return "", errors.New("invalid CLI session id")
	}
	root, err := os.OpenRoot(home)
	if err != nil {
		return "", err
	}
	defer root.Close()
	source := profile(engine, from)
	if err := noLinks(root, source); err != nil {
		return "", err
	}
	var relative string
	if engine == "claude" {
		if id == "" {
			return "", errors.New("missing Claude session id")
		}
		relative = filepath.Join("projects", slug.ReplaceAllString(project, "-"), id+".jsonl")
	} else {
		relative, id, err = findCodex(root, source, id, project)
		if err != nil {
			return "", err
		}
	}
	paths := []string{relative}
	if engine == "claude" {
		subtree := strings.TrimSuffix(relative, ".jsonl")
		err = fs.WalkDir(root.FS(), filepath.Join(source, subtree), func(path string, entry fs.DirEntry, walkErr error) error {
			if errors.Is(walkErr, fs.ErrNotExist) {
				return nil
			}
			if walkErr != nil {
				return walkErr
			}
			if entry.Type()&fs.ModeSymlink != 0 {
				return errors.New("symlink in CLI history")
			}
			if !entry.IsDir() && (strings.HasSuffix(path, ".jsonl") || strings.HasSuffix(path, ".meta.json")) {
				rel, _ := filepath.Rel(source, path)
				paths = append(paths, rel)
			}
			if len(paths) > 128 {
				return errors.New("CLI history has too many files")
			}
			return nil
		})
		if err != nil {
			return "", err
		}
	}
	// Validate and bound every source before writing any destination file.
	data := make([][]byte, len(paths))
	remaining := int64(64 << 20)
	for i, path := range paths {
		full := filepath.Join(source, path)
		if err := noLinks(root, full); err != nil {
			return "", err
		}
		f, err := root.Open(full)
		if err != nil {
			return "", err
		}
		info, statErr := f.Stat()
		if statErr != nil || !info.Mode().IsRegular() {
			f.Close()
			return "", errors.New("invalid CLI history file")
		}
		data[i], err = io.ReadAll(io.LimitReader(f, remaining+1))
		f.Close()
		remaining -= int64(len(data[i]))
		if err != nil {
			return "", err
		}
		if remaining < 0 {
			return "", errors.New("CLI history exceeds 64 MiB")
		}
	}
	for i, path := range paths {
		target := filepath.Join(profile(engine, to), path)
		if err := noLinks(root, target); err != nil {
			return "", err
		}
		if err := root.MkdirAll(filepath.Dir(target), 0700); err != nil {
			return "", err
		}
		if err := writeHistory(root, target, data[i]); err != nil {
			return "", err
		}
	}
	return id, nil
}
