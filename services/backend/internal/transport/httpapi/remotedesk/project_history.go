package remotedesk

import (
	"errors"
	"net/http"

	"kernl.local/harness/backend/internal/app"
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
	a.catalog.Notify()
	w.WriteHeader(http.StatusNoContent)
}

// forgetProject takes a project out of every project list. The folder, its
// chats and its artifacts are left untouched, and opening it again undoes it.
func (a *routes) forgetProject(w http.ResponseWriter, r *http.Request) {
	if err := a.service.ForgetProject(r.URL.Query().Get("project_path")); err != nil {
		if errors.Is(err, app.ErrInvalidWorkspaceChat) {
			response.Error(w, http.StatusBadRequest, "invalid_project_path", "project_path must be an absolute path")
			return
		}
		response.Error(w, http.StatusInternalServerError, "project_forget_failed", err.Error())
		return
	}
	a.catalog.Notify()
	w.WriteHeader(http.StatusNoContent)
}
