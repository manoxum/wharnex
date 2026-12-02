package clisession

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const first = "123e4567-e89b-12d3-a456-426614174000"
const second = "123e4567-e89b-12d3-a456-426614174001"
const account = "account-123e4567-e89b-12d3-a456-426614174002"

func TestPaginatedCodexRequiresNativeTransfer(t *testing.T) {
	home := t.TempDir()
	put(t, home, ".codex/sessions/rollout-"+first+".jsonl", `{"type":"session_meta","payload":{"id":"`+first+`","cwd":"/project","history_mode":"paginated"}}`)
	_, err := Transfer(home, "codex", "default", account, first, "/project")
	if err == nil || !strings.Contains(err.Error(), "Desktop") {
		t.Fatalf("incomplete native history must not report a successful switch: %v", err)
	}
	if _, err := os.Stat(filepath.Join(home, profile("codex", account))); !os.IsNotExist(err) {
		t.Fatal("destination must remain untouched")
	}
}

func put(t *testing.T, home, path, text string) {
	t.Helper()
	full := filepath.Join(home, path)
	if err := os.MkdirAll(filepath.Dir(full), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(full, []byte(text), 0600); err != nil {
		t.Fatal(err)
	}
}

func TestTransferNativeConversation(t *testing.T) {
	for _, engine := range []string{"codex", "claude"} {
		t.Run(engine, func(t *testing.T) {
			home := t.TempDir()
			path := "projects/-project/" + first + ".jsonl"
			content := `{"type":"user","message":{"content":"keep this conversation"}}`
			id := first
			if engine == "codex" {
				path = "sessions/2026/12/rollout-" + first + ".jsonl"
				content = `{"type":"session_meta","payload":{"id":"` + first + `","cwd":"/project"}}` + "\n" + content
				id = ""
				put(t, home, ".codex/sessions/rollout-other.jsonl", `{"type":"session_meta","payload":{"id":"`+second+`","cwd":"/other"}}`)
			} else {
				put(t, home, ".claude/projects/-project/"+first+"/subagents/agent-1.jsonl", "subagent history")
				put(t, home, ".claude/projects/-project/"+second+".jsonl", "unrelated chat")
			}
			put(t, home, profile(engine, "default")+"/"+path, content)
			put(t, home, profile(engine, "default")+"/auth.json", "private credentials")
			put(t, home, profile(engine, account)+"/auth.json", "destination credentials")
			got, err := Transfer(home, engine, "default", account, id, "/project")
			if err != nil || got != first {
				t.Fatalf("transfer: %q %v", got, err)
			}
			body, err := os.ReadFile(filepath.Join(home, profile(engine, account), path))
			if err != nil || string(body) != content {
				t.Fatalf("history was lost: %s %v", body, err)
			}
			auth, _ := os.ReadFile(filepath.Join(home, profile(engine, account), "auth.json"))
			if string(auth) != "destination credentials" {
				t.Fatal("credentials were copied")
			}
			if engine == "claude" {
				body, err = os.ReadFile(filepath.Join(home, profile(engine, account), "projects/-project/"+first+"/subagents/agent-1.jsonl"))
				if err != nil || string(body) != "subagent history" {
					t.Fatal("subagent context lost", err)
				}
				if _, err := os.Stat(filepath.Join(home, profile(engine, account), "projects/-project/"+second+".jsonl")); !os.IsNotExist(err) {
					t.Fatal("unrelated chat copied")
				}
			}
			put(t, home, profile(engine, account)+"/"+path, content+"\ncontinued")
			got, err = Transfer(home, engine, account, "default", first, "/project")
			if err != nil || got != first {
				t.Fatalf("return: %q %v", got, err)
			}
			body, _ = os.ReadFile(filepath.Join(home, profile(engine, "default"), path))
			if !strings.HasSuffix(string(body), "continued") {
				t.Fatal("return restored stale history")
			}
		})
	}
}

func TestTransferRejectsUnsafeOrMissingHistory(t *testing.T) {
	for _, kind := range []string{"missing", "source-link", "target-link", "invalid-account", "invalid-id", "oversized"} {
		t.Run(kind, func(t *testing.T) {
			home := t.TempDir()
			path := "projects/-project/" + first + ".jsonl"
			put(t, home, ".claude/"+path, "conversation")
			from, id := "default", first
			switch kind {
			case "missing":
				id = second
			case "invalid-account":
				from = "../../elsewhere"
			case "invalid-id":
				id = "../auth"
			case "source-link":
				os.Remove(filepath.Join(home, ".claude", path))
				if err := os.Symlink(filepath.Join(home, "credential"), filepath.Join(home, ".claude", path)); err != nil {
					t.Fatal(err)
				}
			case "target-link":
				os.MkdirAll(filepath.Join(home, ".wharnex/claude"), 0700)
				if err := os.Symlink(t.TempDir(), filepath.Join(home, profile("claude", account))); err != nil {
					t.Fatal(err)
				}
			case "oversized":
				if err := os.Truncate(filepath.Join(home, ".claude", path), (64<<20)+1); err != nil {
					t.Fatal(err)
				}
			}
			if _, err := Transfer(home, "claude", from, account, id, "/project"); err == nil {
				t.Fatal("unsafe transfer accepted")
			}
		})
	}
}
