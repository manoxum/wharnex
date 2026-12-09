package git

import (
	"net/http"
	"strings"

	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

// gitConflictHandoff moves the session's Git-origin conflict into the
// dedicated session named in the body and returns that session.
func (a *routes) gitConflictHandoff(w http.ResponseWriter, r *http.Request) {
	var body struct {
		TargetSessionID string `json:"target_session_id"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	updated, err := a.service.HandOffGitConflict(r.Context(), r.PathValue("id"), strings.TrimSpace(body.TargetSessionID))
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_conflict_handoff_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, updated)
}
