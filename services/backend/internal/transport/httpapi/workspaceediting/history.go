package workspaceediting

import (
	"net/http"

	"kernl.local/harness/backend/internal/editorhistory"
)

type HistoryService interface {
	ListEditorHistory(sessionID, path, before string) (editorhistory.Page, error)
	ReadEditorHistory(sessionID, path, version string) (string, error)
	EditorHistoryRetention() (int, error)
	SetEditorHistoryRetention(days int) error
}

func MountHistory(mux *http.ServeMux, service HistoryService) {
	mountLocalHistoryRoute(mux, "GET /api/sessions/{id}/file/history", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		query := r.URL.Query()
		if version := query.Get("version"); version != "" {
			content, err := service.ReadEditorHistory(r.PathValue("id"), query.Get("path"), version)
			if err != nil {
				failure(w, "editor_history_read_failed", "Local history version is unavailable.")
				return
			}
			reply(w, 200, map[string]string{"content": content})
			return
		}
		page, err := service.ListEditorHistory(r.PathValue("id"), query.Get("path"), query.Get("before"))
		if err != nil {
			failure(w, "editor_history_list_failed", "Local history is unavailable for this file.")
			return
		}
		reply(w, 200, page)
	})
	mountLocalHistoryRoute(mux, "GET /api/settings/editor-history", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		days, err := service.EditorHistoryRetention()
		if err != nil {
			failure(w, "editor_history_settings_failed", "Local history settings are unavailable.")
			return
		}
		reply(w, 200, map[string]int{"retention_days": days})
	})
	mountLocalHistoryRoute(mux, "PUT /api/settings/editor-history", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Days int `json:"retention_days"`
		}
		if !decode(w, r, &body) {
			return
		}
		if body.Days < 1 || body.Days > editorhistory.MaxRetentionDays {
			failure(w, "editor_history_settings_invalid", "Retention must be between 1 and 3650 days.")
			return
		}
		if err := service.SetEditorHistoryRetention(body.Days); err != nil {
			failure(w, "editor_history_settings_failed", "Could not save local history settings.")
			return
		}
		reply(w, 200, map[string]int{"retention_days": body.Days})
	})
}

func mountLocalHistoryRoute(mux *http.ServeMux, route string, handle http.HandlerFunc) {
	mux.HandleFunc(route, func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Wharnex-Remote") == "1" {
			reply(w, http.StatusForbidden, map[string]any{"error": map[string]string{
				"code": "editor_history_local_only", "message": "Editor history is available on the local workbench.",
			}})
			return
		}
		handle(w, r)
	})
}
