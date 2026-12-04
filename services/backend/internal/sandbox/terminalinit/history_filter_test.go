package terminalinit

import (
	"encoding/base64"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestRuntimeCommandsNeverEnterHumanShellHistory(t *testing.T) {
	for _, shell := range []string{"bash", "zsh"} {
		t.Run(shell, func(t *testing.T) {
			binary, err := exec.LookPath(shell)
			if err != nil {
				t.Skip("shell unavailable")
			}
			home := t.TempDir()
			history, shared, session := filepath.Join(home, "history"), filepath.Join(home, "shared"), filepath.Join(home, "session")
			legacy := "mkdir -p \"$HOME/.wharnex/codex\" && { echo LEGACY_INTERNAL; printf 'WHARNEX:idle'; }\n"
			if err := os.WriteFile(history, []byte("echo HUMAN_OLD\n"+legacy), 0600); err != nil {
				t.Fatal(err)
			}
			for _, file := range []string{shared, session} {
				if err := os.WriteFile(file, nil, 0600); err != nil {
					t.Fatal(err)
				}
			}
			env := []string{"HOME=" + home, "PATH=" + os.Getenv("PATH"), "TERM=xterm-256color", "WHARNEX_PROJECT_HISTFILE=" + history, "WHARNEX_GLOBAL_HISTFILE=" + shared, "WHARNEX_SESSION_HISTFILE=" + session, "ZDOTDIR=" + home}
			args := []string{"-l", "-i"}
			if shell == "bash" {
				file, err := PrepareBash(home)
				if err != nil {
					t.Fatal(err)
				}
				args = BashArgs(file)
			} else {
				directory, err := PrepareZsh(home)
				if err != nil {
					t.Fatal(err)
				}
				env = ZshEnvironment(env, directory)
			}
			encoded := base64.StdEncoding.EncodeToString([]byte("printf 'RUNTIME_ONLY\\n'\nprintf 'SETUP_ONLY\\n'"))
			automatic := " : WHARNEX_INTERNAL; eval \"$(printf %s '" + encoded + "' | base64 -d)\"\n"
			// A long runtime command is framed as a here-document of short lines (frontend internalInput.ts),
			// so a canonical-mode terminal cannot truncate it; it must stay just as invisible to history.
			long := base64.StdEncoding.EncodeToString([]byte("printf 'HEREDOC_RUNTIME\\n'"))
			automatic += " : WHARNEX_INTERNAL; eval \"$(base64 -d <<'WHARNEX_INTERNAL_END'\n" + long[:8] + "\n" + long[8:] + "\nWHARNEX_INTERNAL_END\n)\"\n"
			cmd := exec.Command(binary, args...)
			cmd.Env = env
			cmd.Stdin = strings.NewReader("echo HUMAN_ONE\n" + automatic + "echo HUMAN_TWO\nprintf '\\n__HISTORY_BEGIN__\\n'; fc -l 1; printf '\\n__HISTORY_END__\\n'\nexit\n")
			output, err := cmd.CombinedOutput()
			if err != nil {
				t.Fatalf("shell failed: %v\n%s", err, output)
			}
			text := string(output)
			begin := strings.LastIndex(text, "\n__HISTORY_BEGIN__\n")
			if begin < 0 {
				t.Fatalf("no native history: %s", text)
			}
			native := strings.SplitN(text[begin+len("\n__HISTORY_BEGIN__\n"):], "\n__HISTORY_END__\n", 2)[0]
			if !strings.Contains(text, "HEREDOC_RUNTIME") {
				t.Fatalf("here-document runtime command did not run: %s", text)
			}
			for _, forbidden := range []string{"WHARNEX_INTERNAL", "LEGACY_INTERNAL", "RUNTIME_ONLY", "SETUP_ONLY", encoded, long[8:]} {
				if strings.Contains(native, forbidden) {
					t.Fatalf("internal command exposed by native history (%s): %s", forbidden, native)
				}
			}
			for _, human := range []string{"HUMAN_OLD", "HUMAN_ONE", "HUMAN_TWO"} {
				if !strings.Contains(native, human) {
					t.Fatalf("human command missing (%s): %s", human, native)
				}
			}
			for _, file := range []string{history, shared} {
				body, err := os.ReadFile(file)
				if err != nil {
					t.Fatal(err)
				}
				if strings.Contains(string(body), encoded) || strings.Contains(string(body), long[8:]) || strings.Contains(string(body), "WHARNEX_INTERNAL") {
					t.Fatalf("new runtime input persisted in %s", filepath.Base(file))
				}
				if !strings.Contains(string(body), "HUMAN_TWO") {
					t.Fatalf("human input not persisted in %s: %s", filepath.Base(file), body)
				}
			}
		})
	}
}
