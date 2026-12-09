package git

import (
	"net/http"
	"strings"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) gitReleaseNotes(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Branch     string `json:"branch"`
		Repository string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	result, err := a.service.GenerateGitReleaseNotes(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Branch)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_release_notes_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) gitCreateRelease(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Branch       string `json:"branch"`
		TagSuffix    string `json:"tag_suffix"`
		Title        string `json:"title"`
		Body         string `json:"body"`
		Confirmation string `json:"confirmation"`
		Repository   string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	if strings.TrimSpace(body.Confirmation) != "publish_release" {
		response.Error(w, http.StatusBadRequest, "git_release_unconfirmed", "publishing a tag and GitHub release requires an explicit confirmation")
		return
	}
	result, err := a.service.CreateGitRelease(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Branch, body.TagSuffix, body.Title, body.Body)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_release_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}
