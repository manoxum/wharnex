package git

import (
	"net/http"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/transport/httpapi/readcache"
)

// Register mounts the project Git surface.
//
// Every mutating route here is an explicit human action taken from the trusted
// local frontend: committing, pushing and merging are never reachable from a
// model plan, which continues to go through Policy and Protected execution.
// That separation is the whole reason these live on their own routes rather
// than becoming plan operations.
type routes struct {
	service   *app.Service
	overviews *readcache.Cache
}

func Register(mux *http.ServeMux, service *app.Service, overviews *readcache.Cache) {
	a := &routes{service: service, overviews: overviews}
	mux.HandleFunc("GET /api/sessions/{id}/git/overview", a.gitOverview)
	mux.HandleFunc("GET /api/sessions/{id}/git/head", a.gitHead)
	mux.HandleFunc("GET /api/sessions/{id}/git/context", a.gitRequestContext)
	mux.HandleFunc("GET /api/sessions/{id}/git/diff", a.gitFileDiff)
	mux.HandleFunc("GET /api/sessions/{id}/git/history", a.gitHistory)
	mux.HandleFunc("GET /api/sessions/{id}/git/contributors", a.gitContributors)
	mux.HandleFunc("GET /api/sessions/{id}/git/history/page", a.gitHistoryPage)
	mux.HandleFunc("GET /api/sessions/{id}/git/history/{sha}", a.gitHistoryCommit)
	mux.HandleFunc("GET /api/sessions/{id}/git/merge-candidates", a.gitMergeCandidates)
	mux.HandleFunc("GET /api/sessions/{id}/git/unpushed", a.gitUnpushed)
	mux.HandleFunc("GET /api/sessions/{id}/git/publication-check", a.gitPublicationCheck)
	mux.HandleFunc("GET /api/sessions/{id}/git/unpushed/{sha}", a.gitUnpushedCommit)
	mux.HandleFunc("POST /api/sessions/{id}/git/preview", a.gitPreview)
	mux.HandleFunc("PUT /api/sessions/{id}/git/commit-mode", a.setGitCommitMode)
	mux.HandleFunc("PUT /api/sessions/{id}/git/conflict-strategy", a.setGitConflictStrategy)
	mux.HandleFunc("PUT /api/sessions/{id}/git/author-settings", a.setGitAuthorSettings)
	mux.HandleFunc("GET /api/sessions/{id}/git/pending/{pending_id}", a.gitPendingCommit)
	mux.HandleFunc("POST /api/sessions/{id}/git/pending/commit", a.commitGitPending)
	mux.HandleFunc("POST /api/sessions/{id}/git/worktree/commit", a.commitGitWorktree)
	mux.HandleFunc("POST /api/sessions/{id}/git/pending/discard", a.discardGitPending)
	mux.HandleFunc("POST /api/sessions/{id}/git/push", a.gitPush)
	mux.HandleFunc("POST /api/sessions/{id}/git/push-selected", a.gitPushSelected)
	mux.HandleFunc("POST /api/sessions/{id}/git/fetch", a.gitFetch)
	mux.HandleFunc("POST /api/sessions/{id}/git/pull", a.gitPull)
	mux.HandleFunc("POST /api/sessions/{id}/git/switch", a.gitSwitch)
	mux.HandleFunc("POST /api/sessions/{id}/git/branches", a.gitCreateBranch)
	mux.HandleFunc("POST /api/sessions/{id}/git/branches/delete", a.gitDeleteBranch)
	mux.HandleFunc("POST /api/sessions/{id}/git/release-notes", a.gitReleaseNotes)
	mux.HandleFunc("POST /api/sessions/{id}/git/releases", a.gitCreateRelease)
	mux.HandleFunc("POST /api/sessions/{id}/git/merge", a.gitMerge)
	mux.HandleFunc("POST /api/sessions/{id}/git/remote-merge", a.gitRemoteMerge)
	mux.HandleFunc("POST /api/sessions/{id}/git/conflict/handoff", a.gitConflictHandoff)
}
