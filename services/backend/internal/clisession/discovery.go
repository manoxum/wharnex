package clisession

import (
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

func noLinks(root *os.Root, path string) error {
	current := ""
	for _, part := range strings.Split(path, string(filepath.Separator)) {
		current = filepath.Join(current, part)
		info, err := root.Lstat(current)
		if errors.Is(err, fs.ErrNotExist) {
			return nil
		}
		if err != nil {
			return err
		}
		if info.Mode()&fs.ModeSymlink != 0 {
			return errors.New("symlink in CLI history path")
		}
	}
	return nil
}

func findCodex(root *os.Root, source, wanted, project string) (string, string, error) {
	var chosen, id, mode string
	var latest int64
	err := fs.WalkDir(root.FS(), filepath.Join(source, "sessions"), func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.Type()&fs.ModeSymlink != 0 {
			return errors.New("symlink in CLI history")
		}
		if entry.IsDir() || !strings.HasPrefix(entry.Name(), "rollout-") || !strings.HasSuffix(path, ".jsonl") {
			return nil
		}
		f, err := root.Open(path)
		if err != nil {
			return err
		}
		var meta struct {
			Type    string `json:"type"`
			Payload struct {
				ID          string `json:"id"`
				Cwd         string `json:"cwd"`
				HistoryMode string `json:"history_mode"`
			} `json:"payload"`
		}
		err = json.NewDecoder(io.LimitReader(f, 1<<20)).Decode(&meta)
		f.Close()
		if err != nil || meta.Type != "session_meta" || meta.Payload.Cwd != project || !sessionID.MatchString(meta.Payload.ID) || (wanted != "" && wanted != meta.Payload.ID) {
			return nil
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		if chosen == "" || info.ModTime().UnixNano() > latest {
			chosen, _ = filepath.Rel(source, path)
			id = meta.Payload.ID
			mode = meta.Payload.HistoryMode
			latest = info.ModTime().UnixNano()
		}
		return nil
	})
	if err != nil {
		return "", "", err
	}
	if chosen == "" {
		return "", "", errors.New("CLI conversation history not found; account was not changed")
	}
	if mode == "paginated" {
		return "", "", errors.New("paginated Codex history requires the Desktop native session transfer")
	}
	return chosen, id, nil
}
