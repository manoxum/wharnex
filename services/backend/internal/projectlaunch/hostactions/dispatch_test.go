package hostactions

import (
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/gitops"
)

func TestSelectedAccountClonesOnHostWithoutPersistingToken(t *testing.T) {
	root := t.TempDir()
	source := filepath.Join(root, "source")
	if err := os.Mkdir(source, 0700); err != nil {
		t.Fatal(err)
	}
	config := filepath.Join(root, "gitconfig")
	contents := "[user]\n name = Fixture\n email = fixture@example.test\n[url \"file://" + source + "\"]\n insteadOf = https://github.com/demo/app.git\n[protocol \"file\"]\n allow = always\n"
	if err := os.WriteFile(config, []byte(contents), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("GIT_CONFIG_GLOBAL", config)
	t.Setenv("GIT_CONFIG_NOSYSTEM", "1")
	for _, args := range [][]string{{"-C", source, "init", "-q", "-b", "main"}, {"-C", source, "commit", "--allow-empty", "-q", "-m", "fixture"}} {
		if output, err := exec.Command("git", args...).CombinedOutput(); err != nil {
			t.Fatalf("fixture git: %v %s", err, output)
		}
	}
	cli := filepath.Join(root, "bin")
	if err := os.Mkdir(cli, 0700); err != nil {
		t.Fatal(err)
	}
	script := `#!/bin/sh
if [ "$1 $2" = 'auth status' ]; then
 printf '%s' '[{"host":"github.com","login":"demo","state":"success","active":true}]'
elif [ "$1 $2" = 'auth token' ]; then
 printf '%s' 'fixture-private-token'
else exit 2
fi
`
	if err := os.WriteFile(filepath.Join(cli, "gh"), []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", cli+string(os.PathListSeparator)+os.Getenv("PATH"))
	result, handled := Dispatch(context.Background(), gitops.HostRequest{Operation: "project_clone", Root: root, Remote: "https://github.com/demo/app.git", Directory: "checkout", AccountHost: "github.com", AccountLogin: "demo"})
	if !handled || result.ExitCode != 0 || result.Error != "" {
		t.Fatalf("host clone failed: %+v", result)
	}
	var destination string
	if json.Unmarshal([]byte(result.Output), &destination) != nil || destination != filepath.Join(root, "checkout") {
		t.Fatal("missing checkout path")
	}
	repositoryConfig, err := os.ReadFile(filepath.Join(destination, ".git", "config"))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(repositoryConfig), "fixture-private-token") || strings.Contains(result.Output, "fixture-private-token") {
		t.Fatal("credential escaped its child environment")
	}
}
