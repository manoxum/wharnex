package remotedesk

import (
	"net/http"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/pairing"
	"kernl.local/harness/backend/internal/projectcatalog"
	"kernl.local/harness/backend/internal/session"
)

type routes struct {
	service      *app.Service
	store        *session.Store
	pairingStore *pairing.Store
	status       func() app.RemoteInputStatus
	catalog      *projectcatalog.Hub
}

func New(service *app.Service, store *session.Store, pairingStore *pairing.Store, status func() app.RemoteInputStatus, catalog *projectcatalog.Hub) *routes {
	return &routes{service: service, store: store, pairingStore: pairingStore, status: status, catalog: catalog}
}
func (a *routes) tunnelStatus() app.RemoteInputStatus { return a.status() }

// Register keeps the paired remote-control surface in one
// place instead of growing the already-large root router. The pairing middleware
// remains the authority that protects every remote API except its public claim
// handshake.
func (a *routes) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/projects/history", a.projectHistory)
	mux.HandleFunc("POST /api/projects/history", a.rememberProjectOpened)
	mux.HandleFunc("DELETE /api/projects/history", a.forgetProject)
	mux.HandleFunc("POST /api/tunnel/control", a.controlTunnel)
	mux.HandleFunc("POST /api/pairing/start", a.startPairing)
	mux.HandleFunc("POST /api/pairing/claim", a.claimPairing)
	mux.HandleFunc("GET /api/pairing/status", a.pairingStatus)
	mux.HandleFunc("DELETE /api/pairing/session", a.endPairingSession)
	mux.HandleFunc("POST /api/sessions/{id}/remote-dispatch", a.remoteDispatch)
}
