package workspaceediting

import (
	"kernl.local/harness/backend/internal/workspacefs"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type editorStub struct{ session, from, to string }

func (s *editorStub) CreateWorkspacePath(string, string, string) (*workspacefs.File, error) {
	return nil, nil
}
func (s *editorStub) RenameWorkspacePath(string, string, string) error { return nil }
func (s *editorStub) DeleteWorkspacePath(string, string) error         { return nil }
func (s *editorStub) CopyWorkspacePath(session, from, to string) error {
	s.session, s.from, s.to = session, from, to
	return nil
}
func TestCopyRouteScopesSourceAndDestinationToTheSession(t *testing.T) {
	service := &editorStub{}
	mux := http.NewServeMux()
	Mount(mux, service)
	request := httptest.NewRequest("POST", "/api/sessions/test-session/files/copy", strings.NewReader(`{"from":"src/a.bin","to":"src/a copy.bin"}`))
	response := httptest.NewRecorder()
	mux.ServeHTTP(response, request)
	if response.Code != 201 || service.session != "test-session" || service.from != "src/a.bin" || service.to != "src/a copy.bin" {
		t.Fatal("copy route lost session or paths")
	}
	request = httptest.NewRequest("POST", "/api/sessions/test-session/files/copy", strings.NewReader(`{"from":"src/a.bin","to":"src/b.bin","command":"untrusted"}`))
	response = httptest.NewRecorder()
	mux.ServeHTTP(response, request)
	if response.Code != 400 {
		t.Fatal("copy route accepted unsupported fields")
	}
}
