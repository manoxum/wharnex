package workspaceediting

import (
	"encoding/json"
	"kernl.local/harness/backend/internal/workspacefs"
	"net/http"
)

type Service interface {
	CreateWorkspacePath(string, string, string) (*workspacefs.File, error)
	RenameWorkspacePath(string, string, string) error
	DeleteWorkspacePath(string, string) error
	CopyWorkspacePath(string, string, string) error
}

func Mount(mux *http.ServeMux, service Service) {
	mux.HandleFunc("POST /api/sessions/{id}/files", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Path string `json:"path"`
			Kind string `json:"kind"`
		}
		if !decode(w, r, &body) {
			return
		}
		file, err := service.CreateWorkspacePath(r.PathValue("id"), body.Path, body.Kind)
		if err != nil {
			failure(w, "workspace_create_failed", err.Error())
			return
		}
		reply(w, 201, map[string]any{"status": "created", "file": file})
	})
	mux.HandleFunc("PATCH /api/sessions/{id}/files", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			From string `json:"from"`
			To   string `json:"to"`
		}
		if !decode(w, r, &body) {
			return
		}
		if err := service.RenameWorkspacePath(r.PathValue("id"), body.From, body.To); err != nil {
			failure(w, "workspace_rename_failed", err.Error())
			return
		}
		reply(w, 200, map[string]any{"status": "renamed", "path": body.To})
	})
	mux.HandleFunc("DELETE /api/sessions/{id}/files", func(w http.ResponseWriter, r *http.Request) {
		if err := service.DeleteWorkspacePath(r.PathValue("id"), r.URL.Query().Get("path")); err != nil {
			failure(w, "workspace_delete_failed", err.Error())
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("POST /api/sessions/{id}/files/copy", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			From string `json:"from"`
			To   string `json:"to"`
		}
		if !decode(w, r, &body) {
			return
		}
		if err := service.CopyWorkspacePath(r.PathValue("id"), body.From, body.To); err != nil {
			failure(w, "workspace_copy_failed", err.Error())
			return
		}
		reply(w, 201, map[string]any{"status": "copied", "path": body.To})
	})
}
func decode(w http.ResponseWriter, r *http.Request, value any) bool {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10))
	decoder.DisallowUnknownFields()
	if decoder.Decode(value) != nil {
		failure(w, "invalid_json", "invalid workspace request")
		return false
	}
	return true
}
func reply(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func failure(w http.ResponseWriter, code, message string) {
	reply(w, 400, map[string]any{"error": map[string]string{"code": code, "message": message}})
}
