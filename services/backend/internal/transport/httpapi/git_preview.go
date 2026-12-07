package httpapi

import (
	"net/http"

	"kernl.local/harness/backend/internal/app"
)

func (a *API) gitPublicationCheck(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	result, err := a.service.GitPublicationCheck(r.Context(), r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusNotFound, "session_not_found", "The session is unavailable")
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (a *API) gitPreview(w http.ResponseWriter, r *http.Request) {
	var body app.GitPreviewRequest
	if !decodeJSON(w, r, &body) {
		return
	}
	preview, err := a.service.PreviewGitOperation(r.Context(), r.PathValue("id"), body)
	if err != nil {
		writeError(w, http.StatusBadRequest, "git_preview_failed", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, preview)
}
