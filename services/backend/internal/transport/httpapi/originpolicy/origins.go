package originpolicy

import "net/http"

// AllowedOrigins is the fixed localhost/127.0.0.1:5173 pair every checkout
// accepted historically, plus this instance's own configured frontend origin
// (HARNESS_FRONTEND_ORIGIN) — needed because two checkouts of this repo can
// each run their frontend on a different loopback port to stay isolated.
func AllowedOrigins(configured string) []string {
	origins := []string{"http://localhost:5173", "http://127.0.0.1:5173"}
	for _, origin := range origins {
		if origin == configured {
			return origins
		}
	}
	return append(origins, configured)
}

func CORS(next http.Handler, allowed []string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		for _, candidate := range allowed {
			if origin == candidate {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Vary", "Origin")
				break
			}
		}
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, If-None-Match")
		w.Header().Set("Access-Control-Expose-Headers", "Content-Disposition, ETag")
		w.Header().Set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
