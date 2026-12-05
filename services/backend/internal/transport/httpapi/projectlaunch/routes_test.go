package projectlaunch

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/projectlaunch/identity"
)

type provisionStub struct {
	selected []identity.Account
	source   string
}

func (s *provisionStub) CreateProject(context.Context, string, string) (string, error) {
	return "/home/demo/new", nil
}
func (s *provisionStub) CloneProject(_ context.Context, source, parent, directory string, account ...identity.Account) (string, error) {
	s.selected = account
	s.source = source
	return "/home/demo/cloned", nil
}
func TestProjectRoutesKeepSelectedAccountInCloneRequest(t *testing.T) {
	service := &provisionStub{}
	mux := http.NewServeMux()
	Mount(mux, service)
	request := httptest.NewRequest("POST", "/api/projects/clone", strings.NewReader(`{"repository_url":"https://github.com/demo/app.git","parent_path":"/home/demo","directory":"app","account":{"host":"github.com","login":"demo","active":true,"state":"success"}}`))
	response := httptest.NewRecorder()
	mux.ServeHTTP(response, request)
	if response.Code != 201 || len(service.selected) != 1 || service.selected[0].Login != "demo" {
		t.Fatalf("clone request lost identity: status %d", response.Code)
	}
}
func TestDiscoveryRejectsRemoteAndForeignOrigins(t *testing.T) {
	mux := http.NewServeMux()
	Mount(mux, &provisionStub{})
	for _, header := range []string{"remote", "origin"} {
		for _, path := range []string{"/api/projects/folders", "/api/projects/git-accounts", "/api/projects/git-repositories"} {
			request := httptest.NewRequest("GET", path, nil)
			if header == "remote" {
				request.Header.Set("X-Wharnex-Remote", "1")
			} else {
				request.Header.Set("Origin", "https://foreign.example")
			}
			response := httptest.NewRecorder()
			mux.ServeHTTP(response, request)
			if response.Code != 403 {
				t.Errorf("%s discovery accepted %s: %d", header, path, response.Code)
			}
		}
	}
}
func TestCloneRejectsUnknownRequestFields(t *testing.T) {
	mux := http.NewServeMux()
	Mount(mux, &provisionStub{})
	request := httptest.NewRequest("POST", "/api/projects/clone", strings.NewReader(`{"command":"shell injection"}`))
	response := httptest.NewRecorder()
	mux.ServeHTTP(response, request)
	if response.Code != 400 {
		t.Fatal("unknown fields accepted")
	}
}
