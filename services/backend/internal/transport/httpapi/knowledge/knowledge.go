package knowledge

import (
	"errors"
	"net/http"

	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) projectKnowledge(w http.ResponseWriter, r *http.Request) {
	current, err := a.store.Get(r.PathValue("id"))
	if err != nil {
		if errors.Is(err, session.ErrNotFound) {
			response.Error(w, http.StatusNotFound, "session_not_found", "session not found")
			return
		}
		response.Error(w, http.StatusInternalServerError, "session_read_failed", err.Error())
		return
	}
	knowledge, ok, err := a.store.GetProjectKnowledge(current.ProjectPath)
	if err != nil {
		response.Error(w, http.StatusInternalServerError, "knowledge_read_failed", err.Error())
		return
	}
	if !ok {
		response.JSON(w, http.StatusOK, map[string]any{"knowledge": nil})
		return
	}
	response.JSON(w, http.StatusOK, map[string]any{"knowledge": knowledge})
}

func (a *routes) requestKnowledge(w http.ResponseWriter, r *http.Request) {
	current, err := a.store.Get(r.PathValue("id"))
	if err != nil {
		if errors.Is(err, session.ErrNotFound) {
			response.Error(w, http.StatusNotFound, "session_not_found", "session not found")
			return
		}
		response.Error(w, http.StatusInternalServerError, "session_read_failed", err.Error())
		return
	}
	requestID := r.PathValue("request_id")
	snapshot, ok := current.RequestKnowledge[requestID]
	if !ok {
		response.Error(w, http.StatusNotFound, "request_knowledge_not_found", "request knowledge snapshot not found")
		return
	}
	if a.bus != nil {
		a.bus.Publish(current.ID, "knowledge.attached", map[string]any{
			"request_id": requestID, "transport": "desktop_archive", "state": snapshot.State,
			"sharing_enabled": snapshot.SharingEnabled, "revision": snapshot.Revision,
			"entry_count": len(snapshot.Entries), "sha256": snapshot.SHA256,
		})
	}
	// BaseEntries is reconciliation-only server state. In particular, when the
	// user disabled sharing it must never hitch a ride in the Desktop archive
	// response and bypass that choice.
	transportSnapshot := snapshot
	transportSnapshot.BaseEntries = nil
	response.JSON(w, http.StatusOK, map[string]any{"knowledge": transportSnapshot})
}
