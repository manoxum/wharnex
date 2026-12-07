package publicationstate

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestInspectDistinguishesOutgoingCommitsFromUncommittedSubmoduleEdits(t *testing.T) {
	root, source := initRepo(t), initRepo(t)
	git(t, root, "-c", "protocol.file.allow=always", "submodule", "add", "-q", source, "services/app")
	git(t, root, "commit", "-qm", "add app")
	app := filepath.Join(root, "services/app")
	setTracking(t, root)
	setTracking(t, app)
	if check := Inspect(context.Background(), root); check.Incomplete || len(check.Repositories) != 0 {
		t.Fatalf("synchronized project got a warning: %+v", check)
	}

	write(t, app, "draft.txt")
	check := Inspect(context.Background(), root)
	if len(check.Repositories) != 1 || check.Repositories[0].Path != "services/app" || !check.Repositories[0].Uncommitted || check.Repositories[0].Outgoing != 0 {
		t.Fatalf("dirty submodule was not identified separately: %+v", check)
	}

	git(t, app, "add", "draft.txt")
	git(t, app, "commit", "-qm", "change app")
	git(t, root, "add", "services/app")
	git(t, root, "commit", "-qm", "update app gitlink")
	check = Inspect(context.Background(), root)
	if len(check.Repositories) != 2 {
		t.Fatalf("expected outgoing commits in root and submodule: %+v", check)
	}
	for index, path := range []string{"", "services/app"} {
		repo := check.Repositories[index]
		if repo.Path != path || repo.Uncommitted || repo.Outgoing != 1 || repo.Branch != "main" || repo.Upstream != "origin/main" {
			t.Fatalf("wrong publication state for %q: %+v", path, repo)
		}
	}
	git(t, app, "update-ref", "refs/remotes/origin/main", "HEAD")
	git(t, root, "update-ref", "refs/remotes/origin/main", "HEAD")
	if check := Inspect(context.Background(), root); check.Incomplete || len(check.Repositories) != 0 {
		t.Fatalf("publication remained pending after local upstream refs caught up: %+v", check)
	}
}

func TestInspectDoesNotInventOutgoingCommitsWithoutRemoteEvidence(t *testing.T) {
	root := initRepo(t)
	if check := Inspect(context.Background(), root); check.Incomplete || len(check.Repositories) != 0 {
		t.Fatalf("local-only project got a push reminder: %+v", check)
	}
	git(t, root, "remote", "add", "origin", "https://example.invalid/project.git")
	check := Inspect(context.Background(), root)
	if len(check.Repositories) != 1 || !check.Repositories[0].Uncompared || check.Repositories[0].Outgoing != 0 {
		t.Fatalf("remote without a reference was reported as known: %+v", check)
	}
	git(t, root, "update-ref", "refs/remotes/origin/main", "HEAD")
	git(t, root, "switch", "-qc", "feature")
	git(t, root, "commit", "--allow-empty", "-qm", "local commit")
	check = Inspect(context.Background(), root)
	if len(check.Repositories) != 1 || check.Repositories[0].Outgoing != 1 || check.Repositories[0].Upstream != "" {
		t.Fatalf("local commits without an upstream were missed: %+v", check)
	}
}

func TestInspectReportsUnpublishedCommitsInsideNestedSubmodules(t *testing.T) {
	root, middle, leaf := initRepo(t), initRepo(t), initRepo(t)
	git(t, middle, "-c", "protocol.file.allow=always", "submodule", "add", "-q", leaf, "shared/parser")
	git(t, middle, "commit", "-qm", "add parser submodule")
	git(t, root, "-c", "protocol.file.allow=always", "submodule", "add", "-q", middle, "services/app")
	git(t, root, "commit", "-qm", "add app submodule")
	git(t, root, "-c", "protocol.file.allow=always", "submodule", "update", "--init", "--recursive")
	worktree := filepath.Join(root, "services/app/shared/parser")
	git(t, worktree, "switch", "-qc", "work")
	git(t, worktree, "commit", "--allow-empty", "-qm", "local nested commit")
	write(t, worktree, "draft.txt")

	check := Inspect(context.Background(), root)
	for _, repo := range check.Repositories {
		if repo.Path == "services/app/shared/parser" && repo.Uncommitted && repo.Outgoing == 1 {
			return
		}
	}
	t.Fatalf("nested unpublished commit and local edits were not both reported: %+v", check)
}

func initRepo(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	git(t, root, "init", "-q", "-b", "main")
	git(t, root, "commit", "--allow-empty", "-qm", "initial")
	return root
}

func setTracking(t *testing.T, root string) {
	t.Helper()
	if exec.Command("git", "-C", root, "remote", "get-url", "origin").Run() != nil {
		git(t, root, "remote", "add", "origin", "https://example.invalid/project.git")
	}
	git(t, root, "update-ref", "refs/remotes/origin/main", "HEAD")
	git(t, root, "branch", "--set-upstream-to=origin/main", "main")
}

func git(t *testing.T, root string, args ...string) {
	t.Helper()
	prefix := []string{"-C", root, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgSign=false"}
	if output, err := exec.Command("git", append(prefix, args...)...).CombinedOutput(); err != nil {
		t.Fatalf("git %v: %v: %s", args, err, output)
	}
}

func write(t *testing.T, root, name string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(root, name), []byte("operator edit\n"), 0o600); err != nil {
		t.Fatal(err)
	}
}
