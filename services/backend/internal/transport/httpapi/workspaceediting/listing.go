package workspaceediting

import (
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/workspacefs"
	"net/http"
)

type SessionReader interface {
	Get(string) (domain.Session, error)
}

func MountListing(mux *http.ServeMux, service SessionReader) {
	mux.HandleFunc("GET /api/sessions/{id}/files", func(w http.ResponseWriter, r *http.Request) {
		session, err := service.Get(r.PathValue("id"))
		if err != nil {
			failure(w, "file_list_failed", err.Error())
			return
		}
		files, err := workspacefs.ListVisible(session.ProjectPath, r.URL.Query()["show"])
		if err != nil {
			failure(w, "file_list_failed", err.Error())
			return
		}
		reply(w, http.StatusOK, files)
	})
}
