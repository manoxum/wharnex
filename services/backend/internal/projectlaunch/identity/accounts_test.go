package identity

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func fakeCLI(t *testing.T) {
	t.Helper()
	directory := t.TempDir()
	script := `#!/bin/sh
if [ "$1 $2" = 'auth status' ]; then
 printf '%s' '[{"host":"github.com","login":"demo","active":true,"state":"success","token":"never-expose"},{"host":"github.com","login":"other","active":false,"state":"success"}]'
elif [ "$1 $2" = 'auth token' ]; then
 printf '%s' 'fixture-token'
elif [ "$1" = 'api' ]; then
 [ "$GH_TOKEN" = 'fixture-token' ] || exit 9
 printf '%s' '[{"name":"demo/private","url":"https://github.com/demo/private.git","private":true,"description":"","updated":""}]'
else exit 2
fi
`
	if err := os.WriteFile(filepath.Join(directory, "gh"), []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", directory)
}
func TestCatalogProjectsMetadataAndSelectedAccountUsesEphemeralEnvironment(t *testing.T) {
	fakeCLI(t)
	ctx := context.Background()
	catalog, err := Accounts(ctx)
	if err != nil || len(catalog.Accounts) != 2 {
		t.Fatalf("account catalogue: %v", err)
	}
	encoded, _ := json.Marshal(catalog)
	if strings.Contains(string(encoded), "never-expose") || strings.Contains(string(encoded), "token") {
		t.Fatal("credential reached public account metadata")
	}
	repositories, err := Repositories(ctx, Account{Host: "github.com", Login: "other"}, 1)
	if err != nil || len(repositories) != 1 || !repositories[0].Private {
		t.Fatalf("selected account repositories: %v", err)
	}
	if _, err := Environment(ctx, Account{Host: "evil.test", Login: "demo"}); err == nil {
		t.Fatal("accepted unknown account host")
	}
	if _, err := Repositories(ctx, catalog.Accounts[0], -1); err == nil {
		t.Fatal("accepted invalid page")
	}
}
func TestSelectedAccountCannotAuthorizeAnotherHostOrEmbeddedCredentials(t *testing.T) {
	account := Account{Host: "github.com", Login: "demo"}
	for _, source := range []string{"https://evil.test/a.git", "https://secret@github.com/a.git", "ssh://github.com/a.git", "https://github.com/a.git?token=secret"} {
		if ValidateClone(source, account) == nil {
			t.Errorf("accepted unsupported repository %s", source)
		}
	}
	if err := ValidateClone("https://github.com/demo/private.git", account); err != nil {
		t.Fatal(err)
	}
}
