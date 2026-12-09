package git

import (
	"net/http"
	"strings"

	"kernl.local/harness/backend/internal/gitsettings"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) setGitCommitMode(w http.ResponseWriter, r *http.Request) {
	var body struct {
		CommitMode string `json:"commit_mode"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	item, err := a.service.GetSession(r.PathValue("id"))
	if err != nil {
		response.Error(w, http.StatusNotFound, "session_not_found", err.Error())
		return
	}
	mode, err := a.service.SetGitCommitMode(item.ProjectPath, gitsettings.CommitMode(strings.TrimSpace(body.CommitMode)))
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_commit_mode_invalid", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, map[string]string{"commit_mode": string(mode)})
}

func (a *routes) setGitConflictStrategy(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ConflictStrategy string `json:"conflict_strategy"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	item, err := a.service.GetSession(r.PathValue("id"))
	if err != nil {
		response.Error(w, http.StatusNotFound, "session_not_found", err.Error())
		return
	}
	strategy, err := a.service.SetGitConflictStrategy(item.ProjectPath, gitsettings.ConflictStrategy(strings.TrimSpace(body.ConflictStrategy)))
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_conflict_strategy_invalid", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, map[string]string{"conflict_strategy": string(strategy)})
}

func (a *routes) setGitAuthorSettings(w http.ResponseWriter, r *http.Request) {
	var body gitsettings.GlobalSettings
	if !response.Decode(w, r, &body) {
		return
	}
	settings, err := a.service.SetGitAuthorSettings(body)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_author_settings_invalid", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, settings)
}
