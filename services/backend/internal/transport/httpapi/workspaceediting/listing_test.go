package workspaceediting

import (
	"encoding/json"
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/workspacefs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

type listingSession struct{ root string }

func (s listingSession) Get(string) (domain.Session, error) {
	return domain.Session{ProjectPath: s.root}, nil
}

func TestListingVisibilityQuery(t *testing.T) {
	root := t.TempDir()
	if err := os.Mkdir(filepath.Join(root, "dist"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "dist/index.js"), []byte("ok"), 0644); err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	MountListing(mux, listingSession{root})
	for _, test := range []struct {
		query string
		count int
	}{{"", 0}, {"?show=dist", 2}, {"?show=.git", 0}} {
		response := httptest.NewRecorder()
		mux.ServeHTTP(response, httptest.NewRequest("GET", "/api/sessions/test/files"+test.query, nil))
		if response.Code != 200 {
			t.Fatal(response.Code)
		}
		var listing workspacefs.Listing
		if err := json.Unmarshal(response.Body.Bytes(), &listing); err != nil {
			t.Fatal(err)
		}
		if len(listing.Files) != test.count {
			t.Fatalf("%s: %s", test.query, response.Body)
		}
	}
}
