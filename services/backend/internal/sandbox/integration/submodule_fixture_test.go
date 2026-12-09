package integration_test

import (
	"testing"

	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
)

// gitAllowFile runs git with permission to use a file:// submodule source,
// which Git denies by default since CVE-2022-39253.
func gitAllowFile(t *testing.T, dir string, args ...string) string {
	t.Helper()
	return repositoryfixture.Git(t, dir, append([]string{"-c", "protocol.file.allow=always"}, args...)...)
}

// newHostRepoWithSubmodule builds the shape that broke host integration: a
// superproject with one initialized submodule.
func newHostRepoWithSubmodule(t *testing.T, subPath string) string {
	t.Helper()
	origin := repositoryfixture.New(t, "lib.txt", "v1\n")
	root := repositoryfixture.New(t, "hello.txt", "before\n")
	gitAllowFile(t, root, "submodule", "add", "-q", "--", origin, subPath)
	repositoryfixture.Git(t, root, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "add submodule")
	return root
}
