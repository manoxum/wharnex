package workspacefs

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"

	contextbundle "kernl.local/harness/backend/internal/contextbundle"
)

const MaxEditableBytes int64 = 2 * 1024 * 1024

type Entry struct {
	Path string `json:"path"`
	Name string `json:"name"`
	Kind string `json:"kind"`
	Size int64  `json:"size"`
}

type File struct {
	Path    string `json:"path"`
	Content string `json:"content"`
	SHA256  string `json:"sha256"`
	Size    int64  `json:"size"`
}

func Read(root, rel string) (File, error) {
	path, err := safeExistingFile(root, rel)
	if err != nil {
		return File{}, err
	}
	info, err := os.Stat(path)
	if err != nil {
		return File{}, err
	}
	if info.Size() > MaxEditableBytes {
		return File{}, fmt.Errorf("file exceeds %d byte editor limit", MaxEditableBytes)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return File{}, err
	}
	if !utf8.Valid(data) || containsNUL(data) {
		return File{}, errors.New("binary/non-UTF8 file cannot be opened in text editor")
	}
	return File{Path: filepath.ToSlash(filepath.Clean(rel)), Content: string(data), SHA256: hash(data), Size: int64(len(data))}, nil
}

// OpenPreview applies the same containment, exclusion and symlink boundary as
// the editor, but leaves content streaming to the HTTP layer.
func OpenPreview(root, rel string) (*os.File, os.FileInfo, error) {
	if contextbundle.IsEditorEnvironmentFile(rel) {
		return nil, nil, errors.New("environment files are not available through preview")
	}
	path, err := safeExistingFile(root, rel)
	if err != nil {
		return nil, nil, err
	}
	handle, err := os.Open(path)
	if err != nil {
		return nil, nil, err
	}
	info, err := handle.Stat()
	if err != nil {
		handle.Close()
		return nil, nil, err
	}
	return handle, info, nil
}

func Write(root, rel, content, expectedSHA string) (File, error) {
	if int64(len(content)) > MaxEditableBytes {
		return File{}, fmt.Errorf("file exceeds %d byte editor limit", MaxEditableBytes)
	}
	path, err := safeTargetFile(root, rel)
	if err != nil {
		return File{}, err
	}
	mode := os.FileMode(0o644)
	if existing, err := os.ReadFile(path); err == nil {
		if expectedSHA != "" && hash(existing) != expectedSHA {
			return File{}, errors.New("file changed on disk; reload before saving")
		}
		if info, statErr := os.Stat(path); statErr == nil {
			mode = info.Mode().Perm()
		}
	} else if !os.IsNotExist(err) {
		return File{}, err
	} else if expectedSHA != "" {
		return File{}, errors.New("file was removed from disk; reopen before saving")
	}

	parent := filepath.Dir(path)
	if err := os.MkdirAll(parent, 0o755); err != nil {
		return File{}, err
	}
	tmp, err := os.CreateTemp(parent, ".kernl-save-*")
	if err != nil {
		return File{}, err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)
	if _, err := tmp.WriteString(content); err != nil {
		tmp.Close()
		return File{}, err
	}
	if err := tmp.Chmod(mode); err != nil {
		tmp.Close()
		return File{}, err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return File{}, err
	}
	if err := tmp.Close(); err != nil {
		return File{}, err
	}
	if err := os.Rename(tmpName, path); err != nil {
		return File{}, err
	}
	return Read(root, rel)
}

func ensureInside(root, target string) error {
	rootAbs, err := filepath.Abs(root)
	if err != nil {
		return err
	}
	targetAbs, err := filepath.Abs(target)
	if err != nil {
		return err
	}
	rel, err := filepath.Rel(rootAbs, targetAbs)
	if err != nil {
		return err
	}
	if rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return errors.New("path escapes project root")
	}
	return nil
}

func containsNUL(data []byte) bool {
	for _, b := range data {
		if b == 0 {
			return true
		}
	}
	return false
}

func hash(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}
