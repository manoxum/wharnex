package clitranscript

import (
	"path/filepath"
	"testing"
)

func TestCodexUsageUsesExactNativeSession(t *testing.T) {
	home := t.TempDir()
	root := filepath.Join(home, ".codex/sessions/2026/12/03")
	otherID := "8910734d-7824-47e9-92be-d361a7baee57"
	row := func(tokens string) string {
		return `{"type":"event_msg","payload":{"type":"token_count","info":{"last_token_usage":{"input_tokens":1000,"cached_input_tokens":` + tokens + `},"model_context_window":200000}}}`
	}
	write(t, filepath.Join(root, "rollout-first-"+sid+".jsonl"), `{"type":"session_meta","payload":{"cwd":"/work/app"}}`, row("900"))
	write(t, filepath.Join(root, "rollout-second-"+otherID+".jsonl"), `{"type":"session_meta","payload":{"cwd":"/work/app"}}`, row("100"))
	got, err := ReadUsage(home, "codex", "default", sid, "/work/app")
	if err != nil || got == nil || got.CacheReadTokens != 900 {
		t.Fatalf("usage crossed sessions: %+v %v", got, err)
	}
	for _, project := range []string{"/other", "/missing"} {
		if got, err := ReadUsage(home, "codex", "default", sid, project); err != nil || got != nil {
			t.Fatalf("project mismatch: %+v %v", got, err)
		}
	}
	if got, err := ReadUsage(home, "codex", "default", "9910734d-7824-47e9-92be-d361a7baee57", "/work/app"); err != nil || got != nil {
		t.Fatalf("missing session fell back: %+v %v", got, err)
	}
	if _, err := ReadUsage(home, "codex", "default", "../../etc/passwd", "/work/app"); err == nil {
		t.Fatal("invalid session accepted")
	}
}
