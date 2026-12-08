package workspaceediting

import (
	"hash/fnv"
	"path/filepath"
	"sync"

	"kernl.local/harness/backend/internal/contextbundle"
	"kernl.local/harness/backend/internal/editorhistory"
	"kernl.local/harness/backend/internal/workspacefs"
)

func canTrack(path string) bool {
	return !contextbundle.IsEditorEnvironmentFile(path) && !contextbundle.ShouldIgnoreWithPatterns(path, false, nil)
}

// Serialize saves to the same path across sessions so a successful write and
// its history are ordered together. Stripes bound the lock table.
var saveLocks [64]sync.Mutex

func (h *History) Save(target Targets, path, content, expectedSHA string) (workspacefs.File, error) {
	hash := fnv.New32a()
	_, _ = hash.Write([]byte(filepath.Join(target.Project, filepath.FromSlash(path))))
	lock := &saveLocks[hash.Sum32()%uint32(len(saveLocks))]
	lock.Lock()
	defer lock.Unlock()

	var before workspacefs.File
	if h != nil && canTrack(path) {
		before, _ = workspacefs.Read(target.Project, path)
	}
	file, err := workspacefs.Write(target.Project, path, content, expectedSHA)
	if err != nil {
		return workspacefs.File{}, err
	}
	if h != nil && canTrack(file.Path) {
		if err := h.store.Record(target.Project, file.Path,
			editorhistory.Snapshot{Content: before.Content, SHA256: before.SHA256},
			editorhistory.Snapshot{Content: file.Content, SHA256: file.SHA256},
		); err != nil {
			target.Publish("editor.history_write_failed", map[string]any{"path": file.Path})
		}
	}
	if target.Mirror != "" {
		_, _ = workspacefs.Write(target.Mirror, path, content, "")
	}
	target.Publish("editor.file_saved", map[string]any{"path": path, "sha256": file.SHA256})
	return file, nil
}
