package workspaceediting

import (
	"net/http"

	"kernl.local/harness/backend/internal/workspacefs"
)

type WorkspaceSearchService interface {
	SearchWorkspace(sessionID string, options workspacefs.SearchOptions) (workspacefs.SearchResult, error)
}

func MountSearch(mux *http.ServeMux, service WorkspaceSearchService, decodeJSON func(http.ResponseWriter, *http.Request, any) bool) {
	mux.HandleFunc("POST /api/sessions/{id}/search", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Query         string `json:"query"`
			CaseSensitive bool   `json:"case_sensitive"`
			Regex         bool   `json:"regex"`
			WholeWord     bool   `json:"whole_word"`
			Fuzzy         bool   `json:"fuzzy"`
			Limit         int    `json:"limit"`
		}
		if !decodeJSON(w, r, &body) {
			return
		}
		result, err := service.SearchWorkspace(r.PathValue("id"), workspacefs.SearchOptions{
			Query: body.Query, CaseSensitive: body.CaseSensitive, Regex: body.Regex, WholeWord: body.WholeWord, Fuzzy: body.Fuzzy, Limit: body.Limit,
		})
		if err != nil {
			failure(w, "workspace_search_failed", err.Error())
			return
		}
		reply(w, http.StatusOK, result)
	})
}
