package clitranscript

import (
	"errors"
	"io/fs"
	"path/filepath"
	"strings"
)

// Explicit native identities must never fall back to a sibling chat's usage.
// The project-only lookup remains compatible with older context-meter callers.
func codexUsageSession(root, projectPath, sessionID string) (string, error) {
	if sessionID == "" {
		return newestCodexSession(root, projectPath)
	}
	if !sessionPattern.MatchString(sessionID) {
		return "", errors.New("invalid session id")
	}
	var found string
	err := filepath.WalkDir(root, func(file string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return nil
		}
		if strings.HasPrefix(entry.Name(), "rollout-") && strings.HasSuffix(entry.Name(), "-"+sessionID+".jsonl") && sessionCwd(file) == projectPath {
			found = file
			return fs.SkipAll
		}
		return nil
	})
	return found, err
}
