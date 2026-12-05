package readcache

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestMutationsInvalidateTheirSessionOnly(t *testing.T) {
	cache := New(time.Minute)
	prime := func(session string) {
		cache.Do(Key(session, ""), func() (any, error) { return "v", nil })
	}
	fresh := func(session string) bool {
		hit := true
		cache.Do(Key(session, ""), func() (any, error) { hit = false; return "v", nil })
		return hit
	}
	handler := InvalidateOnMutation(cache, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	call := func(method, path string) {
		handler.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(method, path, nil))
	}

	prime("a")
	prime("b")
	call(http.MethodGet, "/api/sessions/a/git/overview")
	call(http.MethodPost, "/api/sessions/a/terminal/sessions/p/input")
	if !fresh("a") {
		t.Fatal("reads and terminal input must not invalidate")
	}
	call(http.MethodPost, "/api/sessions/a/git/worktree/commit")
	if fresh("a") {
		t.Fatal("a mutation must invalidate its session")
	}
	if !fresh("b") {
		t.Fatal("another session must be untouched")
	}
}

func TestSessionOf(t *testing.T) {
	if id, ok := SessionOf("/api/sessions/s1/git/overview"); !ok || id != "s1" {
		t.Fatalf("id=%q ok=%v", id, ok)
	}
	if _, ok := SessionOf("/api/health"); ok {
		t.Fatal("non-session path")
	}
}
