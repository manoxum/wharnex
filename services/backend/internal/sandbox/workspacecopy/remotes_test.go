package workspacecopy

import (
	"testing"
)

func TestSafeSandboxRemoteURLRejectsCredentialsAndNonHTTPS(t *testing.T) {
	if got, ok := safeSandboxRemoteURL("https://github.com/example/project.git"); !ok || got == "" {
		t.Fatalf("expected plain HTTPS remote to be accepted")
	}
	for _, raw := range []string{"https://token@github.com/example/project.git", "git@github.com:example/project.git", "file:///tmp/repo", "/tmp/repo"} {
		if _, ok := safeSandboxRemoteURL(raw); ok {
			t.Fatalf("unsafe sandbox remote accepted: %s", raw)
		}
	}
}
