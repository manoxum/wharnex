package git

import (
	"net/http"
	"strings"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) gitFetch(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Remote     string `json:"remote"`
		Repository string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	result, err := a.service.FetchRemote(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Remote)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_fetch_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) gitPull(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Remote     string `json:"remote"`
		Branch     string `json:"branch"`
		Repository string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	result, err := a.service.PullBranch(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Remote, body.Branch)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_pull_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) gitSwitch(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Branch     string `json:"branch"`
		Repository string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	result, err := a.service.SwitchBranch(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Branch)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_switch_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) gitCreateBranch(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Branch     string `json:"branch"`
		StartPoint string `json:"start_point"`
		Repository string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	result, err := a.service.CreateBranch(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Branch, body.StartPoint)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_branch_create_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) gitDeleteBranch(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Branch       string `json:"branch"`
		Confirmation string `json:"confirmation"`
		Repository   string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	if strings.TrimSpace(body.Confirmation) != "delete_branch" {
		response.Error(w, http.StatusBadRequest, "git_branch_delete_unconfirmed", "branch deletion requires an explicit confirmation")
		return
	}
	result, err := a.service.DeleteBranch(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Branch)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_branch_delete_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}
