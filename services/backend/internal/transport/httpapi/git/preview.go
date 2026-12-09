package git

import (
	"net/http"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) gitPublicationCheck(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	result, err := a.service.GitPublicationCheck(r.Context(), r.PathValue("id"))
	if err != nil {
		response.Error(w, http.StatusNotFound, "session_not_found", "The session is unavailable")
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) gitPreview(w http.ResponseWriter, r *http.Request) {
	var body app.GitPreviewRequest
	if !response.Decode(w, r, &body) {
		return
	}
	preview, err := a.service.PreviewGitOperation(r.Context(), r.PathValue("id"), body)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_preview_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, preview)
}
