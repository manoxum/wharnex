package git

import (
	"net/http"
	"strings"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) gitMerge(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Ref        string `json:"ref"`
		Repository string `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	result, err := a.service.MergeBranchIntoCurrent(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.Ref)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_merge_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) gitRemoteMerge(w http.ResponseWriter, r *http.Request) {
	var body struct {
		TargetRef    string   `json:"target_ref"`
		SourceRefs   []string `json:"source_refs"`
		Confirmation string   `json:"confirmation"`
		Repository   string   `json:"repository"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	if strings.TrimSpace(body.Confirmation) != "merge_remote" {
		response.Error(w, http.StatusBadRequest, "git_remote_merge_unconfirmed", "remote branch merge requires an explicit confirmation")
		return
	}
	result, err := a.service.MergeRemoteBranches(app.WithGitRepository(r.Context(), body.Repository), r.PathValue("id"), body.TargetRef, body.SourceRefs)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_remote_merge_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}
