package response

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDecodePreservesStrictBoundedRequests(t *testing.T) {
	for _, body := range []string{`{"unexpected":true}`, `{"name":"` + strings.Repeat("a", 2<<20) + `"}`, `{`} {
		var target struct {
			Name string `json:"name"`
		}
		response := httptest.NewRecorder()
		if Decode(response, httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body)), &target) {
			t.Fatal("accepted invalid or oversized request")
		}
		if response.Code != 400 || !strings.Contains(response.Body.String(), `"code":"invalid_json"`) {
			t.Fatalf("invalid envelope: %d %s", response.Code, response.Body.String())
		}
	}
	var target struct {
		Name string `json:"name"`
	}
	if !Decode(httptest.NewRecorder(), httptest.NewRequest(http.MethodPost, "/", strings.NewReader(`{"name":"Wharnex"}`)), &target) || target.Name != "Wharnex" {
		t.Fatal("valid request failed")
	}
}

func TestStructuredErrorKeepsRecoveryDetail(t *testing.T) {
	response := httptest.NewRecorder()
	JSONError(response, 409, "conflict", "Review the selected records", map[string]string{"sid": "row_1"})
	var body struct {
		Error  map[string]string
		Detail map[string]string
	}
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if response.Code != 409 || response.Header().Get("Content-Type") != "application/json" || body.Error["code"] != "conflict" || body.Detail["sid"] != "row_1" {
		t.Fatalf("response contract changed: %#v", body)
	}
}
