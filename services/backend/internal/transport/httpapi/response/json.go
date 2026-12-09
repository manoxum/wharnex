package response

import (
	"encoding/json"
	"io"
	"net/http"
)

func Decode(w http.ResponseWriter, r *http.Request, target any) bool {
	dec := json.NewDecoder(io.LimitReader(r.Body, 2<<20))
	dec.DisallowUnknownFields()
	if err := dec.Decode(target); err != nil {
		Error(w, 400, "invalid_json", err.Error())
		return false
	}
	return true
}
func Error(w http.ResponseWriter, status int, code, message string) {
	JSON(w, status, map[string]any{"error": map[string]string{"code": code, "message": message}})
}

// writeJSONError carries structured data alongside the error envelope, for a
// refusal the client must act on rather than merely display — a blocked
// selective commit has to name the records that must be included.
func JSONError(w http.ResponseWriter, status int, code, message string, detail any) {
	JSON(w, status, map[string]any{
		"error":  map[string]string{"code": code, "message": message},
		"detail": detail,
	})
}
func JSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
