package branchinventory_test

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"testing"

	"kernl.local/harness/backend/internal/hostrepo/branchinventory"
)

func git(t *testing.T, dir string, args ...string) {
	t.Helper()
	cmd := exec.Command("git", append([]string{"-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false"}, args...)...)
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("git %v: %v\n%s", args, err, output)
	}
}

func repository(t *testing.T, branches ...string) string {
	t.Helper()
	dir := t.TempDir()
	git(t, dir, "init", "-q", "-b", "main")
	git(t, dir, "commit", "-q", "--allow-empty", "-m", "base")
	for _, branch := range branches {
		git(t, dir, "branch", branch)
	}
	return dir
}

func TestLocalListsOnlyBranchesUnderThePrefixAndMarksTheCheckedOutOne(t *testing.T) {
	dir := repository(t, "whx/req_a", "whx/req_b/nested", "whx/other", "whx-req_c", "feature")
	git(t, dir, "checkout", "-q", "whx/req_a")
	git(t, dir, "update-ref", "refs/remotes/origin/whx/req_remote", "HEAD")
	got, err := branchinventory.Local(context.Background(), dir, "whx/req_")
	if err != nil {
		t.Fatal(err)
	}
	want := []branchinventory.Branch{{Name: "whx/req_a", Current: true}, {Name: "whx/req_b/nested"}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Local = %#v, want %#v", got, want)
	}
}

func TestCollectKeepsInputOrderAndReportsMissingAndBrokenProjects(t *testing.T) {
	plain := t.TempDir()
	if err := os.WriteFile(filepath.Join(plain, "file"), nil, 0o600); err != nil {
		t.Fatal(err)
	}
	paths := []string{filepath.Join(t.TempDir(), "gone"), plain}
	for index := 0; index < 2*branchinventory.Workers; index++ {
		paths = append(paths, repository(t, "whx/req_x"))
	}
	projects := branchinventory.Collect(context.Background(), paths, "whx/req_")
	if len(projects) != len(paths) || !projects[0].Missing || projects[1].Err == nil {
		t.Fatalf("missing/broken projects not reported: %#v", projects[:2])
	}
	for index, project := range projects[2:] {
		if project.Path != paths[index+2] || project.Err != nil || len(project.Repositories) != 1 {
			t.Fatalf("project %d out of order or failed: %#v", index+2, project)
		}
		if got := project.Repositories[0].Branches; len(got) != 1 || got[0].Name != "whx/req_x" {
			t.Fatalf("project %d branches = %#v", index+2, got)
		}
	}
}
