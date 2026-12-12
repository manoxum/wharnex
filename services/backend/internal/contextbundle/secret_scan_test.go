package contextbundle

import (
	"strings"
	"testing"
)

// containsSecret must keep answering exactly as upper-casing a copy of the file did.
func TestContainsSecretMatchesCaseInsensitiveMarkers(t *testing.T) {
	cases := map[string]bool{
		"-----begin private key-----\nabc":               true,
		"x\n-----BEGIN RSA PRIVATE KEY-----\n":           true,
		"openai_api_key=sk-abc":                          true,
		"export Aws_Secret_Access_Key=abc":               true,
		"GITHUB_TOKEN=ghp_abc":                           true,
		"OPENAI_API_KEY=":                                false,
		"github_token=gho_abc":                           false,
		"plain source text":                              false,
		"":                                               false,
		"\x00OPENAI_API_KEY=SK-binary":                   false,
		"ação OPENAI_API_KEY=sk-x":                       true,
		"-----BEGIN PRIVATE KEY----":                     false,
		strings.Repeat("a", 1<<16) + "GITHUB_TOKEN=GHP_": true,
	}
	for input, want := range cases {
		if got := containsSecret([]byte(input)); got != want {
			t.Errorf("containsSecret(%q) = %v, want %v", input[:min(len(input), 40)], got, want)
		}
	}
}
