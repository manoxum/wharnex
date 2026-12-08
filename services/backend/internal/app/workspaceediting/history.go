package workspaceediting

import (
	"errors"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/editorhistory"
	"kernl.local/harness/backend/internal/workspacefs"
)

var errEditorHistoryUnavailable = errors.New("local editor history is unavailable")

type History struct {
	store   *editorhistory.Store
	session func(string) (domain.Session, error)
}

func NewHistory(store *editorhistory.Store, session func(string) (domain.Session, error)) *History {
	return &History{store: store, session: session}
}

func (h *History) EditorHistoryRetention() (int, error) {
	if h == nil {
		return 0, errEditorHistoryUnavailable
	}
	return h.store.RetentionDays()
}

func (h *History) SetEditorHistoryRetention(days int) error {
	if h == nil {
		return errEditorHistoryUnavailable
	}
	return h.store.SetRetentionDays(days)
}

func (h *History) ListEditorHistory(sessionID, path, before string) (editorhistory.Page, error) {
	project, path, err := h.target(sessionID, path)
	if err != nil {
		return editorhistory.Page{}, err
	}
	return h.store.List(project, path, before)
}

func (h *History) ReadEditorHistory(sessionID, path, version string) (string, error) {
	project, path, err := h.target(sessionID, path)
	if err != nil {
		return "", err
	}
	return h.store.Read(project, path, version, workspacefs.MaxEditableBytes)
}

func (h *History) target(sessionID, path string) (string, string, error) {
	if h == nil {
		return "", "", errEditorHistoryUnavailable
	}
	item, err := h.session(sessionID)
	if err != nil {
		return "", "", err
	}
	file, err := workspacefs.Read(item.ProjectPath, path)
	if err != nil {
		return "", "", err
	}
	if !canTrack(file.Path) {
		return "", "", errEditorHistoryUnavailable
	}
	return item.ProjectPath, file.Path, nil
}
