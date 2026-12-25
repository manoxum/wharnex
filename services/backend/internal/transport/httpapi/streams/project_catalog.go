package streams

import (
	"net/http"

	"kernl.local/harness/backend/internal/domain"
)

type projectCatalogEvent struct {
	Type     string                   `json:"type"`
	Projects []domain.KnownProjectRef `json:"projects"`
}

// projectCatalogEvents sends the whole project list on connect and again each
// time a project enters or leaves it, so a reconnect needs no replay.
func (a *routes) projectCatalogEvents(w http.ResponseWriter, r *http.Request) {
	a.serveLiveStream(w, r, func(stream liveStream) {
		snapshots, cancel := a.catalog.Subscribe()
		defer cancel()
		events := make(chan projectCatalogEvent)
		stop := make(chan struct{})
		defer close(stop)
		go func() {
			for projects := range snapshots {
				select {
				case events <- projectCatalogEvent{Type: "projects.snapshot", Projects: projects}:
				case <-stop:
					return
				}
			}
		}()
		pumpLiveStream(stream, events)
	})
}
