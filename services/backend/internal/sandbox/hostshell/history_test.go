package hostshell

import (
	"kernl.local/harness/backend/internal/projectstate"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/terminalinit"
)

func TestLocalTerminalCommandUsesProjectScopedHistoryInsteadOfHostHistory(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	if _, err := os.Stat("/bin/bash"); err != nil {
		t.Skip("bash is unavailable")
	}
	project := t.TempDir()
	execution := t.TempDir()
	wharnexRoot := t.TempDir()
	hostHistory := filepath.Join(t.TempDir(), "host-history")
	t.Setenv("SHELL", "/bin/bash")
	t.Setenv("HISTFILE", hostHistory)
	t.Setenv("WHARNESS_ROOT", wharnexRoot)

	cmd, err := Command(contracts.Workspace{
		Path:        execution,
		SourcePath:  execution,
		ProjectPath: project,
	}, contracts.TerminalOptions{ID: "term-one", Cwd: "."})
	if err != nil {
		t.Fatal(err)
	}

	want := filepath.Join(testProjectState(t, project), "terminal", "history", "bash")
	if got := terminalinit.EnvironmentValue(cmd.Env, "HISTFILE"); got != want {
		t.Fatalf("HISTFILE = %q, want project-scoped %q", got, want)
	}
	if got := terminalinit.EnvironmentValue(cmd.Env, "WHARNEX_PROJECT_HISTFILE"); got != want {
		t.Fatalf("WHARNEX_PROJECT_HISTFILE = %q, want %q", got, want)
	}
	if got := terminalinit.EnvironmentValue(cmd.Env, "WHARNEX_OS_HISTFILE"); got != hostHistory {
		t.Fatalf("WHARNEX_OS_HISTFILE = %q, want %q", got, hostHistory)
	}
	wantGlobal := filepath.Join(testProjectState(t, wharnexRoot), "terminal", "history", "wharnex", "commands")
	if got := terminalinit.EnvironmentValue(cmd.Env, "WHARNEX_GLOBAL_HISTFILE"); got != wantGlobal {
		t.Fatalf("WHARNEX_GLOBAL_HISTFILE = %q, want %q", got, wantGlobal)
	}
	wantSession := filepath.Join(testProjectState(t, project), "terminal", "history", ".session-term-one")
	if got := terminalinit.EnvironmentValue(cmd.Env, "WHARNEX_SESSION_HISTFILE"); got != wantSession {
		t.Fatalf("WHARNEX_SESSION_HISTFILE = %q, want %q", got, wantSession)
	}
	initFile := filepath.Join(testProjectState(t, project), "terminal", terminalinit.BashInitName)
	if got := strings.Join(cmd.Args[1:], " "); got != "--rcfile "+initFile+" -i" {
		t.Fatalf("bash must start through the project terminal init: %q", got)
	}
	if data, err := os.ReadFile(initFile); err != nil ||
		!strings.Contains(string(data), `HISTFILE="$WHARNEX_PROJECT_HISTFILE"`) ||
		!strings.Contains(string(data), `WHARNEX_OS_HISTFILE=$HOME/.bash_history`) {
		t.Fatalf("project terminal init does not configure scoped history: %v %q", err, data)
	}
	if _, err := os.Stat(want); err != nil {
		t.Fatalf("project history file was not prepared: %v", err)
	}
	if _, err := os.Stat(hostHistory); !os.IsNotExist(err) {
		t.Fatalf("host history path was unexpectedly touched: %v", err)
	}
}

func TestProjectTerminalHistoriesStayIndependent(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	first := t.TempDir()
	second := t.TempDir()
	firstPath, err := prepareTerminalHistory(contracts.Workspace{Path: first, SourcePath: first}, "/bin/bash")
	if err != nil {
		t.Fatal(err)
	}
	secondPath, err := prepareTerminalHistory(contracts.Workspace{Path: second, SourcePath: second}, "/bin/bash")
	if err != nil {
		t.Fatal(err)
	}
	if firstPath == secondPath {
		t.Fatalf("separate projects share history path %q", firstPath)
	}
	if err := os.WriteFile(firstPath, []byte("echo first\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	secondData, err := os.ReadFile(secondPath)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(secondData), "echo first") {
		t.Fatal("one project's terminal history leaked into another project")
	}
}

func TestPrepareTerminalHistoryRejectsSymlinkDirectoryComponent(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	project := t.TempDir()
	outside := t.TempDir()
	if err := os.Symlink(outside, filepath.Join(project, ".harness")); err != nil {
		t.Fatal(err)
	}
	if _, err := prepareTerminalHistory(contracts.Workspace{Path: project, SourcePath: project}, "/bin/bash"); err == nil {
		t.Fatal("symlink history directory was accepted")
	}
}

func TestPrepareTerminalHistoryRejectsSymlinkHistoryFile(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	project := t.TempDir()
	dir := filepath.Join(testProjectState(t, project), "terminal", "history")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(t.TempDir(), "outside-history")
	if err := os.WriteFile(target, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(target, filepath.Join(dir, "bash")); err != nil {
		t.Fatal(err)
	}
	if _, err := prepareTerminalHistory(contracts.Workspace{Path: project, SourcePath: project}, "/bin/bash"); err == nil {
		t.Fatal("symlink history file was accepted")
	}
}
func TestWharnexTerminalHistoryIsSharedAcrossProjects(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	t.Setenv("WHARNESS_ROOT", t.TempDir())
	first := t.TempDir()
	second := t.TempDir()
	firstProject, err := prepareTerminalHistory(contracts.Workspace{Path: first, SourcePath: first}, "/bin/bash")
	if err != nil {
		t.Fatal(err)
	}
	secondProject, err := prepareTerminalHistory(contracts.Workspace{Path: second, SourcePath: second}, "/bin/bash")
	if err != nil {
		t.Fatal(err)
	}
	firstGlobal, err := prepareWharnexTerminalHistory()
	if err != nil {
		t.Fatal(err)
	}
	secondGlobal, err := prepareWharnexTerminalHistory()
	if err != nil {
		t.Fatal(err)
	}
	if firstProject == secondProject {
		t.Fatalf("project histories unexpectedly share %q", firstProject)
	}
	if firstGlobal == "" || firstGlobal != secondGlobal {
		t.Fatalf("Wharnex history = %q then %q, want one shared path", firstGlobal, secondGlobal)
	}
}

func testProjectState(t *testing.T, project string) string {
	t.Helper()
	state, err := projectstate.Ensure(project)
	if err != nil {
		t.Fatal(err)
	}
	return state
}
