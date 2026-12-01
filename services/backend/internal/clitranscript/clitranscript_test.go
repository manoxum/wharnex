package clitranscript

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const sid = "7910734d-7824-47e9-92be-d361a7baee57"

func write(t *testing.T, path string, lines ...string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(strings.Join(lines, "\n")+"\n"), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestReadClaudeSession(t *testing.T) {
	home := t.TempDir()
	write(t, filepath.Join(home, ".claude/projects/-work-app", sid+".jsonl"),
		`{"type":"session-owner"}`,
		`{"type":"user","message":{"role":"user","content":[{"type":"text","text":"corrige o login"}]},"timestamp":"t1"}`,
		`{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"Vou ver o ficheiro."},{"type":"tool_use","name":"Read","input":{"file_path":"/work/app/login.go"}}]}}`,
		`{"type":"user","message":{"role":"user","content":[{"type":"tool_result","content":"package login"}]}}`,
		`{"type":"user","isMeta":true,"message":{"role":"user","content":"ignorado"}}`)
	got, err := Read(home, "claude", "default", sid, "/work/app")
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 4 {
		t.Fatalf("want 4 turns, got %+v", got)
	}
	if got[0].Role != "user" || got[0].Text != "corrige o login" || got[1].Role != "assistant" {
		t.Fatalf("unexpected leading turns: %+v", got[:2])
	}
	if got[2].Role != "tool_call" || got[2].Tool != "Read" || len(got[2].Files) != 1 || got[2].Files[0] != "/work/app/login.go" {
		t.Fatalf("tool call not normalised: %+v", got[2])
	}
	if got[3].Role != "tool_result" || got[3].Text != "package login" {
		t.Fatalf("tool result not normalised: %+v", got[3])
	}
}

func TestReadCodexSessionUsesNewestForTheProject(t *testing.T) {
	home := t.TempDir()
	meta := func(cwd string) string { return `{"type":"session_meta","payload":{"cwd":"` + cwd + `"}}` }
	write(t, filepath.Join(home, ".codex/sessions/2026/12/01/rollout-a.jsonl"), meta("/work/app"),
		`{"type":"response_item","payload":{"type":"message","role":"assistant","content":[{"type":"output_text","text":"resposta"}]}}`)
	write(t, filepath.Join(home, ".codex/sessions/2026/12/01/rollout-b.jsonl"), meta("/other"),
		`{"type":"response_item","payload":{"type":"message","role":"assistant","content":[{"type":"output_text","text":"outro projeto"}]}}`)
	write(t, filepath.Join(home, ".codex/sessions/2026/12/01/rollout-c.jsonl"), meta("/work/app"),
		`{"type":"response_item","payload":{"type":"message","role":"developer","content":[{"type":"input_text","text":"x"}]}}`,
		`{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"<environment_context>x"}]}}`,
		`{"type":"response_item","payload":{"type":"message","role":"user","content":[{"type":"input_text","text":"faz o deploy"}]}}`,
		`{"type":"response_item","payload":{"type":"function_call","name":"shell","arguments":"{\"cmd\":\"ls\"}"}}`,
		`{"type":"response_item","payload":{"type":"function_call_output","output":"a.txt"}}`)
	got, err := Read(home, "codex", "default", "", "/work/app")
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 3 || got[0].Text != "faz o deploy" || got[1].Role != "tool_call" || got[1].Tool != "shell" || got[2].Role != "tool_result" || got[2].Text != "a.txt" {
		t.Fatalf("unexpected transcript: %+v", got)
	}
}

func TestReadRejectsBadInputAndMissingFiles(t *testing.T) {
	home := t.TempDir()
	if _, err := Read(home, "claude", "../x", sid, "/p"); err == nil {
		t.Fatal("account traversal must be rejected")
	}
	if _, err := Read(home, "claude", "default", "../../etc/passwd", "/p"); err == nil {
		t.Fatal("session id traversal must be rejected")
	}
	if got, err := Read(home, "claude", "default", sid, "/p"); err != nil || got != nil {
		t.Fatalf("a missing session is an empty transcript: %v %v", got, err)
	}
}

func TestReadSubagentsSummarisesTaskFilesAndResult(t *testing.T) {
	home := t.TempDir()
	dir := filepath.Join(home, ".claude/projects/-work-app", sid, "subagents")
	write(t, filepath.Join(dir, "agent-abc.jsonl"),
		`{"type":"user","message":{"role":"user","content":"Migra os filtros"}}`,
		`{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","name":"Edit","input":{"file_path":"/work/app/a.ts"}}]}}`,
		`{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"Filtros migrados."}]}}`)
	write(t, filepath.Join(dir, "agent-abc.meta.json"), `{"description":"Migrate filters","agentType":"general-purpose","finished":true}`)
	got, err := ReadSubagents(home, "claude", "default", sid, "/work/app")
	if err != nil || len(got) != 1 {
		t.Fatalf("want one subagent: %+v %v", got, err)
	}
	a := got[0]
	if a.ID != "abc" || a.Task != "Migra os filtros" || a.Result != "Filtros migrados." || a.ToolCalls != 1 || len(a.Files) != 1 || !a.Finished || a.Description != "Migrate filters" {
		t.Fatalf("unexpected summary: %+v", a)
	}
	if none, _ := ReadSubagents(home, "codex", "default", sid, "/work/app"); none != nil {
		t.Fatal("codex records no subagents")
	}
}

func TestReadUsageClaudeContextAndCacheLifetime(t *testing.T) {
	home := t.TempDir()
	write(t, filepath.Join(home, ".claude/projects/-work-app", sid+".jsonl"),
		`{"type":"assistant","timestamp":"2026-12-01T10:00:00.000Z","message":{"model":"claude-sonnet-5-5","usage":{"input_tokens":4,"cache_creation_input_tokens":2000,"cache_read_input_tokens":98000,"cache_creation":{"ephemeral_1h_input_tokens":2000,"ephemeral_5m_input_tokens":0}}}}`,
		`{"type":"user","message":{"role":"user","content":"x"}}`,
		`{"type":"assistant","timestamp":"2026-12-01T10:05:00.000Z","message":{"model":"claude-sonnet-5-5","usage":{"input_tokens":6,"cache_creation_input_tokens":0,"cache_read_input_tokens":100000,"cache_creation":{"ephemeral_1h_input_tokens":0,"ephemeral_5m_input_tokens":0}}}}`)
	usage, err := ReadUsage(home, "claude", "default", sid, "/work/app")
	if err != nil || usage == nil {
		t.Fatalf("usage: %+v %v", usage, err)
	}
	if usage.ContextTokens != 100006 || usage.ContextWindow != 200000 || usage.CacheTTLSeconds != 3600 || usage.LastActivityAt != "2026-12-01T10:05:00.000Z" {
		t.Fatalf("unexpected usage: %+v", usage)
	}
}

func TestReadUsageClaudeBeyond200kUsesTheExtendedWindow(t *testing.T) {
	home := t.TempDir()
	write(t, filepath.Join(home, ".claude/projects/-work-app", sid+".jsonl"),
		`{"type":"assistant","timestamp":"t","message":{"usage":{"input_tokens":4,"cache_creation_input_tokens":2429,"cache_read_input_tokens":236779,"cache_creation":{"ephemeral_5m_input_tokens":2429}}}}`)
	usage, _ := ReadUsage(home, "claude", "default", sid, "/work/app")
	if usage == nil || usage.ContextWindow != 1000000 || usage.CacheTTLSeconds != 300 {
		t.Fatalf("unexpected usage: %+v", usage)
	}
}

func TestReadUsageCodexContextAndAllowance(t *testing.T) {
	home := t.TempDir()
	write(t, filepath.Join(home, ".codex/sessions/2026/12/01/rollout-a.jsonl"), `{"type":"session_meta","payload":{"cwd":"/work/app"}}`,
		`{"timestamp":"2026-12-01T21:17:51.126Z","type":"event_msg","payload":{"type":"token_count","info":{"last_token_usage":{"input_tokens":25948,"cached_input_tokens":25600},"model_context_window":475000},"rate_limits":{"primary":{"used_percent":1.0,"resets_at":1796168420},"secondary":{"used_percent":97.0,"resets_at":1796700000}}}}`)
	usage, err := ReadUsage(home, "codex", "default", "", "/work/app")
	if err != nil || usage == nil {
		t.Fatalf("usage: %+v %v", usage, err)
	}
	if usage.ContextTokens != 25948 || usage.ContextWindow != 475000 || usage.CacheTTLSeconds != 0 || usage.LimitUsedPercent != 97 || usage.LimitResetsAt != 1796700000 {
		t.Fatalf("unexpected usage: %+v", usage)
	}
}

func TestReadUsageMissingSessionIsEmpty(t *testing.T) {
	if usage, err := ReadUsage(t.TempDir(), "claude", "default", sid, "/p"); usage != nil || err != nil {
		t.Fatalf("a missing session has no usage: %+v %v", usage, err)
	}
}
