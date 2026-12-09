package remotedesk

import (
	"net/http"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) projectHistory(w http.ResponseWriter, _ *http.Request) {
	projects, err := a.service.ProjectHistory()
	if err != nil {
		response.Error(w, http.StatusInternalServerError, "project_history_failed", err.Error())
		return
	}
	if projects == nil {
		projects = []domain.KnownProjectRef{}
	}
	response.JSON(w, http.StatusOK, map[string]any{"projects": projects})
}

func (a *routes) rememberProjectOpened(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ProjectPath string `json:"project_path"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	if err := a.service.RememberProjectOpened(body.ProjectPath); err != nil {
		response.Error(w, http.StatusBadRequest, "invalid_project_path", err.Error())
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
