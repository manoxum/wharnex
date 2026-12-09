package git

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPublishingRoutesRetainExplicitConfirmationBeforeCallingTheService(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, nil, nil)
	for path, code := range map[string]string{
		"/git/push": "git_push_unconfirmed", "/git/push-selected": "git_push_unconfirmed",
		"/git/releases": "git_release_unconfirmed", "/git/remote-merge": "git_remote_merge_unconfirmed",
	} {
		t.Run(path, func(t *testing.T) {
			response := httptest.NewRecorder()
			mux.ServeHTTP(response, httptest.NewRequest(http.MethodPost, "/api/sessions/ses_test"+path, strings.NewReader(`{}`)))
			if response.Code != 400 || !strings.Contains(response.Body.String(), code) {
				t.Fatalf("unexpected confirmation boundary: %d %s", response.Code, response.Body.String())
			}
		})
	}
}
