package git

import (
	"net/http"
	"strings"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) gitPush(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Remote       string `json:"remote"`
		Branch       string `json:"branch"`
		SetUpstream  bool   `json:"set_upstream"`
		Confirmation string `json:"confirmation"`
		Repository   string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	// Pushing publishes code to a remote other people read, which is the one
	// action on this surface that reaches outside the operator's machine and
	// cannot be undone by a local reset. The explicit confirmation token makes
	// it impossible to trigger by a stray click or a replayed request.
	if strings.TrimSpace(body.Confirmation) != "push" {
		response.Error(w, http.StatusBadRequest, "git_push_unconfirmed", "pushing to a remote requires an explicit confirmation")
		return
	}
	result, err := a.service.PushBranch(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Remote, body.Branch, body.SetUpstream)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_push_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) gitPushSelected(w http.ResponseWriter, r *http.Request) {
	var body struct {
		CommitSHAs   []string `json:"commit_shas"`
		Confirmation string   `json:"confirmation"`
		Repository   string   `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	if strings.TrimSpace(body.Confirmation) != "push" {
		response.Error(w, http.StatusBadRequest, "git_push_unconfirmed", "pushing to a remote requires an explicit confirmation")
		return
	}
	result, err := a.service.PushSelectedCommits(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.CommitSHAs)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_push_selected_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}
