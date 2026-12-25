package remotedesk

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"kernl.local/harness/backend/internal/domain"
)

func call(t *testing.T, api *routes, method, target, body string, want int) string {
	t.Helper()
	mux := http.NewServeMux()
	api.Register(mux)
	recorder := httptest.NewRecorder()
	mux.ServeHTTP(recorder, httptest.NewRequest(method, target, strings.NewReader(body)))
	if recorder.Code != want {
		t.Fatalf("%s %s = %d %s", method, target, recorder.Code, recorder.Body.String())
	}
	return recorder.Body.String()
}

func TestForgottenProjectStaysOutUntilOpenedAgain(t *testing.T) {
	api := projectHistoryAPI()
	const path = "/work/with session"
	if err := api.store.Put(domain.Session{ID: "ses", ProjectPath: path, State: "ready", CreatedAt: time.Now()}); err != nil {
		t.Fatal(err)
	}
	const history = "/api/projects/history"
	if body := call(t, api, http.MethodGet, history, "", http.StatusOK); !strings.Contains(body, path) {
		t.Fatalf("session project missing: %s", body)
	}
	call(t, api, http.MethodDelete, history+"?project_path="+url.QueryEscape(path), "", http.StatusNoContent)
	if body := call(t, api, http.MethodGet, history, "", http.StatusOK); strings.Contains(body, path) {
		t.Fatalf("session history brought the project back: %s", body)
	}
	call(t, api, http.MethodPost, history, `{"project_path":"`+path+`"}`, http.StatusNoContent)
	if body := call(t, api, http.MethodGet, history, "", http.StatusOK); !strings.Contains(body, path) {
		t.Fatalf("reopened project missing: %s", body)
	}
	call(t, api, http.MethodDelete, history+"?project_path=relative", "", http.StatusBadRequest)
	call(t, api, http.MethodDelete, history, "", http.StatusBadRequest)
}

func TestProjectLeavesTheListWithItsFolder(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	api := projectHistoryAPI()
	project := filepath.Join(home, "project")
	if err := os.Mkdir(project, 0o700); err != nil {
		t.Fatal(err)
	}
	const history = "/api/projects/history"
	call(t, api, http.MethodPost, history, `{"project_path":"`+project+`"}`, http.StatusNoContent)
	if body := call(t, api, http.MethodGet, history, "", http.StatusOK); !strings.Contains(body, project) {
		t.Fatalf("project missing: %s", body)
	}
	if err := os.Remove(project); err != nil {
		t.Fatal(err)
	}
	if body := call(t, api, http.MethodGet, history, "", http.StatusOK); strings.Contains(body, project) {
		t.Fatalf("deleted folder still listed: %s", body)
	}
}
