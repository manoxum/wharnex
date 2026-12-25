package streams

import (
	"net/http"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/audit"
	"kernl.local/harness/backend/internal/config"
	"kernl.local/harness/backend/internal/gitlive"
	"kernl.local/harness/backend/internal/projectcatalog"
	"kernl.local/harness/backend/internal/session"
)

type routes struct {
	service *app.Service
	store   *session.Store
	bus     *audit.Bus
	cfg     config.Config
	gitHub  *gitlive.Hub
	catalog *projectcatalog.Hub
}

// Register owns bounded session/PTY streaming; it grants no model-plan terminal access.
func Register(mux *http.ServeMux, service *app.Service, store *session.Store, bus *audit.Bus, cfg config.Config, gitHub *gitlive.Hub, catalog *projectcatalog.Hub) {
	a := &routes{service: service, store: store, bus: bus, cfg: cfg, gitHub: gitHub, catalog: catalog}
	mux.HandleFunc("GET /api/projects/history/events", a.projectCatalogEvents)
	mux.HandleFunc("GET /api/sessions/{id}/events", a.events)
	mux.HandleFunc("POST /api/sessions/{id}/terminal/sessions", a.openInteractiveTerminal)
	mux.HandleFunc("GET /api/sessions/{id}/terminal/sessions/{terminal_id}/events", a.interactiveTerminalEvents)
	mux.HandleFunc("POST /api/sessions/{id}/terminal/sessions/{terminal_id}/input", a.interactiveTerminalInput)
	mux.HandleFunc("POST /api/sessions/{id}/terminal/sessions/{terminal_id}/resize", a.interactiveTerminalResize)
	mux.HandleFunc("DELETE /api/sessions/{id}/terminal/sessions/{terminal_id}", a.closeInteractiveTerminal)
}
