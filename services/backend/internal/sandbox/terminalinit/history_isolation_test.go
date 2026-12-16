package terminalinit

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// A terminal inherits the project history when it starts and then must not
// pull lines written by other concurrently open terminals.
func TestBashTerminalDoesNotReceiveConcurrentHistory(t *testing.T) {
	binary, err := exec.LookPath("bash")
	if err != nil {
		t.Skip("bash unavailable")
	}
	home := t.TempDir()
	history, shared, session := filepath.Join(home, "history"), filepath.Join(home, "shared"), filepath.Join(home, "session")
	if err := os.WriteFile(history, []byte("echo INHERITED\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	for _, file := range []string{shared, session} {
		if err := os.WriteFile(file, nil, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	init, err := PrepareBash(home)
	if err != nil {
		t.Fatal(err)
	}
	// The leading-space command simulates another terminal appending to the
	// shared project file; ignorespace keeps it out of this shell's own list.
	script := "echo OWN\n printf 'echo FOREIGN\\n' >> \"$WHARNEX_PROJECT_HISTFILE\"\necho NEXT\n history > \"$HOME/listed\"\nexit\n"
	cmd := exec.Command(binary, BashArgs(init)...)
	cmd.Env = []string{"HOME=" + home, "PATH=" + os.Getenv("PATH"), "TERM=xterm-256color", "WHARNEX_PROJECT_HISTFILE=" + history, "WHARNEX_GLOBAL_HISTFILE=" + shared, "WHARNEX_SESSION_HISTFILE=" + session}
	cmd.Stdin = strings.NewReader(script)
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("bash: %v\n%s", err, output)
	}
	listed, err := os.ReadFile(filepath.Join(home, "listed"))
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"echo INHERITED", "echo OWN", "echo NEXT"} {
		if !strings.Contains(string(listed), want) {
			t.Errorf("history missing %q:\n%s", want, listed)
		}
	}
	if strings.Contains(string(listed), "FOREIGN") {
		t.Errorf("history received another terminal's command:\n%s", listed)
	}
	project, _ := os.ReadFile(history)
	for _, want := range []string{"echo OWN", "echo NEXT", "echo FOREIGN"} {
		if !strings.Contains(string(project), want) {
			t.Errorf("project history missing %q:\n%s", want, project)
		}
	}
}
