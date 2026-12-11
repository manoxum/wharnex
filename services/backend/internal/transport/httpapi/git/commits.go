package git

import (
	"net/http"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) gitPendingCommit(w http.ResponseWriter, r *http.Request) {
	record, err := a.service.PendingCommitDiff(r.PathValue("id"), r.PathValue("pending_id"))
	if err != nil {
		response.Error(w, http.StatusNotFound, "pending_commit_not_found", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, record)
}

func (a *routes) commitGitPending(w http.ResponseWriter, r *http.Request) {
	var body struct {
		PendingIDs []string `json:"pending_ids"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	result, err := a.service.CommitPending(r.Context(), r.PathValue("id"), body.PendingIDs)
	if err != nil {
		// A blocked selection is the operator's to widen, not a server fault:
		// it carries the records they need to include.
		response.JSONError(w, http.StatusConflict, "git_commit_blocked", err.Error(), result)
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) commitGitWorktree(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Message    string   `json:"message"`
		Paths      []string `json:"paths"`
		Repository string   `json:"repository"`
		All        bool     `json:"all"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	ctx := app.WithGitRepository(r.Context(), body.Repository)
	var result app.GitWorktreeCommitResult
	var err error
	if body.All {
		result, err = a.service.CommitAllWorkingFiles(ctx, r.PathValue("id"), body.Message)
	} else {
		result, err = a.service.CommitWorkingFiles(ctx, r.PathValue("id"), body.Message, body.Paths)
	}
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_worktree_commit_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, result)
}

func (a *routes) discardGitPending(w http.ResponseWriter, r *http.Request) {
	var body struct {
		PendingIDs []string `json:"pending_ids"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	removed, err := a.service.DiscardPending(r.PathValue("id"), body.PendingIDs)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_pending_discard_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, map[string]int{"removed": removed})
}
