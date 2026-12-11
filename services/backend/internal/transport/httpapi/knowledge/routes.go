package knowledge

import (
	"net/http"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/audit"
	"kernl.local/harness/backend/internal/session"
)

type routes struct {
	service *app.Service
	store   *session.Store
	bus     *audit.Bus
}

// Register owns knowledge sharing, durable catalog and request snapshots.
func Register(mux *http.ServeMux, service *app.Service, store *session.Store, bus *audit.Bus) {
	a := &routes{service: service, store: store, bus: bus}
	mux.HandleFunc("PUT /api/sessions/{id}/knowledge-sharing", a.knowledgeSharing)
	mux.HandleFunc("GET /api/sessions/{id}/knowledge", a.projectKnowledge)
	mux.HandleFunc("GET /api/sessions/{id}/knowledge/catalog", a.knowledgeCatalog)
	mux.HandleFunc("POST /api/sessions/{id}/knowledge/export", a.knowledgeExport)
	mux.HandleFunc("POST /api/sessions/{id}/knowledge/import", a.knowledgeImport)
	mux.HandleFunc("POST /api/sessions/{id}/knowledge/clear", a.knowledgeClear)
	mux.HandleFunc("POST /api/sessions/{id}/knowledge/adopt-legacy-files", a.knowledgeAdoptLegacyFiles)
	mux.HandleFunc("POST /api/sessions/{id}/knowledge/consolidate", a.knowledgeConsolidate)
	mux.HandleFunc("GET /api/sessions/{id}/requests/{request_id}/knowledge", a.requestKnowledge)
}
