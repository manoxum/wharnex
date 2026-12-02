package workspacemodes_test

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"kernl.local/harness/backend/internal/config"
	"kernl.local/harness/backend/internal/transport/httpapi"
)

func TestRetiredPlanningAndExecutionRoutesAreNotMounted(t *testing.T) {
	handler := httpapi.New(nil, nil, nil, config.Config{StateFile: filepath.Join(t.TempDir(), "state.json")})
	for _, route := range []struct{ method, path string }{
		{http.MethodGet, "/api/sessions/project/orchestrator/overview"},
		{http.MethodPost, "/api/sessions/project/orchestrator/plans/propose"},
		{http.MethodPost, "/api/sessions/project/orchestrator/tasks/task/start"},
		{http.MethodPost, "/api/sessions/project/orchestrator/tasks/task/worker-bundle"},
	} {
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, httptest.NewRequest(route.method, route.path, nil))
		if response.Code != http.StatusNotFound {
			t.Fatalf("retired route %s %s remains mounted: %d", route.method, route.path, response.Code)
		}
	}
}
