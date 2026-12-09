package repositoryfixture

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/sandbox/workspacecopy"
)

func Git(t *testing.T, dir string, args ...string) string {
	t.Helper()
	cmd := exec.Command("git", append([]string{"-C", dir}, args...)...)
	cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("git %v: %v: %s", args, err, output)
	}
	return strings.TrimSpace(string(output))
}

func Require(t *testing.T) {
	t.Helper()
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git is not installed")
	}
}

// New creates a real Git repository with one commit, mirroring
// what every Wharnex project already guarantees (internal/projectgit.Ensure).
func New(t *testing.T, fileName, content string) string {
	t.Helper()
	root := t.TempDir()
	Git(t, root, "init", "-q")
	if err := os.WriteFile(filepath.Join(root, fileName), []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	Git(t, root, "add", fileName)
	Git(t, root, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "initial")
	return root
}

// Clone mirrors workspacecopy.CloneBaseline: a real local clone preserving host
// history, which is exactly what workspacecopy.Copy already produces today.
func Clone(t *testing.T, hostPath string) string {
	t.Helper()
	dest := t.TempDir() + "-sandbox"
	if err := workspacecopy.CloneBaseline(hostPath, dest); err != nil {
		t.Fatal(err)
	}
	return dest
}

func Write(t *testing.T, root, name, content string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(root, name), []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
}

// CommitOnBranch writes content and commits it on a branch rooted at from.
func CommitOnBranch(t *testing.T, repo, branch, from, file, content string) {
	t.Helper()
	Git(t, repo, "checkout", "-q", "-B", branch, from)
	if err := os.WriteFile(filepath.Join(repo, file), []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	Git(t, repo, "add", file)
	Git(t, repo, "-c", "user.name=T", "-c", "user.email=t@example.invalid", "commit", "-qm", branch)
}
