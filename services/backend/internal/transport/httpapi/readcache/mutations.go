package readcache

import (
	"net/http"
	"strings"
)

// SessionOf returns the session id of an /api/sessions/{id}/... path.
func SessionOf(path string) (string, bool) {
	rest, ok := strings.CutPrefix(path, "/api/sessions/")
	if !ok {
		return "", false
	}
	id, _, _ := strings.Cut(rest, "/")
	return id, id != ""
}

// InvalidateOnMutation drops a session's cached reads around every request
// that may change it, before the handler (so nothing reads a half-applied
// state into the cache) and after it (so the next read sees the result).
// Terminal keystrokes and the event stream are excluded: they are constant
// and are not repository mutations; a repository change they cause is
// reported by the Git observer, which invalidates as well.
func InvalidateOnMutation(cache *Cache, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id, ok := SessionOf(r.URL.Path)
		mutating := ok && r.Method != http.MethodGet && r.Method != http.MethodHead && r.Method != http.MethodOptions &&
			!strings.Contains(r.URL.Path, "/terminal/") && !strings.HasSuffix(r.URL.Path, "/events")
		if !mutating {
			next.ServeHTTP(w, r)
			return
		}
		cache.Invalidate(id)
		defer cache.Invalidate(id)
		next.ServeHTTP(w, r)
	})
}
