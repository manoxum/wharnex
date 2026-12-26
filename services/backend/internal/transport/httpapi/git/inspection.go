package git

import (
	"context"
	"net/http"
	"strconv"
	"strings"
	"time"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/transport/httpapi/readcache"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) gitOverview(w http.ResponseWriter, r *http.Request) {
	id, repository := r.PathValue("id"), r.URL.Query().Get("repository")
	value, err := a.overviews.Do(readcache.Key(id, repository), func() (any, error) {
		ctx := app.WithGitRepository(context.WithoutCancel(r.Context()), repository)
		// Every repository of the project is asked for in the same refresh.
		// Without a shared inventory each of them would measure all the others.
		shared, err := a.overviews.Do(readcache.Key(id, inventoryDetail), func() (any, error) {
			return a.service.GitInventory(ctx, id)
		})
		if err == nil {
			ctx = app.WithGitInventory(ctx, shared.(app.GitInventory))
		}
		return a.service.GitOverview(ctx, id)
	})
	if err != nil {
		response.Error(w, http.StatusNotFound, "session_not_found", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, value)
}

// inventoryDetail cannot collide with a repository path, which has no NUL.
const inventoryDetail = "\x00inventory"

// OverviewCacheTTL bounds how long one Git overview is shared between the
// surfaces and change events that poll it; mutations and observed Git changes
// invalidate it sooner.
const OverviewCacheTTL = 1500 * time.Millisecond

func (a *routes) gitHead(w http.ResponseWriter, r *http.Request) {
	head, err := a.service.GitHead(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"))
	if err != nil {
		response.Error(w, http.StatusNotFound, "session_not_found", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, head)
}

func (a *routes) gitRequestContext(w http.ResponseWriter, r *http.Request) {
	snapshot, err := a.service.RequestGitContext(r.Context(), r.PathValue("id"))
	if err != nil {
		response.Error(w, http.StatusNotFound, "session_not_found", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, snapshot)
}

func (a *routes) gitHistory(w http.ResponseWriter, r *http.Request) {
	all := strings.EqualFold(strings.TrimSpace(r.URL.Query().Get("all")), "true")
	commits, err := a.service.GitHistory(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"), r.URL.Query()["ref"], all)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_history_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, commits)
}

func (a *routes) gitContributors(w http.ResponseWriter, r *http.Request) {
	overview, err := a.service.GitContributors(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"))
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_contributors_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, overview)
}

func (a *routes) gitHistoryPage(w http.ResponseWriter, r *http.Request) {
	all := strings.EqualFold(strings.TrimSpace(r.URL.Query().Get("all")), "true")
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	offset, _ := strconv.Atoi(r.URL.Query().Get("offset"))
	page, err := a.service.GitHistoryPage(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"), r.URL.Query()["ref"], all, limit, offset)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_history_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, page)
}

func (a *routes) gitHistoryCommit(w http.ResponseWriter, r *http.Request) {
	detail, err := a.service.GitHistoryCommit(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"), r.PathValue("sha"))
	if err != nil {
		response.Error(w, http.StatusNotFound, "git_history_commit_not_found", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, detail)
}

func (a *routes) gitMergeCandidates(w http.ResponseWriter, r *http.Request) {
	branches, err := a.service.GitMergeCandidates(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"), r.URL.Query().Get("target"))
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_merge_candidates_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, branches)
}

func (a *routes) gitUnpushed(w http.ResponseWriter, r *http.Request) {
	overview, err := a.service.GitUnpushed(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"))
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_unpushed_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, overview)
}

func (a *routes) gitUnpushedCommit(w http.ResponseWriter, r *http.Request) {
	detail, err := a.service.GitUnpushedCommit(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"), r.PathValue("sha"))
	if err != nil {
		response.Error(w, http.StatusNotFound, "git_unpushed_commit_not_found", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, detail)
}

func (a *routes) gitFileDiff(w http.ResponseWriter, r *http.Request) {
	diff, err := a.service.GitFileDiff(app.WithGitRepository(r.Context(), r.URL.Query().Get("repository")), r.PathValue("id"), r.URL.Query().Get("path"))
	if err != nil {
		response.Error(w, http.StatusBadRequest, "git_diff_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, diff)
}
