// Package clitranscript reads the conversation a CLI engine (adr/ADR-0100) recorded in its own
// session files, so a context transfer can carry what the CLI said and ran, not only what Wharnex saw.
package clitranscript

import (
	"bufio"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// Message is the canonical form of one turn, whichever CLI recorded it. Role is user, assistant,
// tool_call or tool_result; Tool names the tool of a call and Files lists the paths a call touches.
type Message struct {
	Role  string   `json:"role"`
	Text  string   `json:"text"`
	Tool  string   `json:"tool,omitempty"`
	Files []string `json:"files,omitempty"`
	At    string   `json:"at,omitempty"`
}

// Subagent summarises one subagent a CLI session spawned: what it was asked, what it touched and how it ended.
type Subagent struct {
	ID          string   `json:"id"`
	Description string   `json:"description,omitempty"`
	Kind        string   `json:"kind,omitempty"`
	Task        string   `json:"task"`
	Result      string   `json:"result"`
	Files       []string `json:"files,omitempty"`
	ToolCalls   int      `json:"tool_calls"`
	Finished    bool     `json:"finished"`
}

const (
	maxSubagents      = 30
	maxTextPerMessage = 6000
	maxMessages       = 400
	maxLineBytes      = 16 << 20
)

var (
	accountPattern = regexp.MustCompile(`^(?:default|account-[a-f0-9-]{36})$`)
	sessionPattern = regexp.MustCompile(`^[0-9a-fA-F-]{36}$`)
	slugPattern    = regexp.MustCompile(`[^A-Za-z0-9]`)
)

// Read returns the recorded turns for one chat's CLI session, oldest first and bounded in size.
// Claude Code sessions are pinned by id; Codex uses the newest session recorded for the project,
// which is the one `resume --last` continues.
func Read(home, engine, account, sessionID, projectPath string) ([]Message, error) {
	if !accountPattern.MatchString(account) {
		return nil, errors.New("invalid account")
	}
	switch engine {
	case "claude":
		if !sessionPattern.MatchString(sessionID) {
			return nil, errors.New("invalid session id")
		}
		root := filepath.Join(home, ".claude")
		if account != "default" {
			root = filepath.Join(home, ".wharnex", "claude", account)
		}
		path := filepath.Join(root, "projects", slugPattern.ReplaceAllString(projectPath, "-"), sessionID+".jsonl")
		return parseFile(path, parseClaudeLine)
	case "codex":
		root := filepath.Join(home, ".codex")
		if account != "default" {
			root = filepath.Join(home, ".wharnex", "codex", account)
		}
		path, err := newestCodexSession(filepath.Join(root, "sessions"), projectPath)
		if err != nil || path == "" {
			return nil, err
		}
		return parseFile(path, parseCodexLine)
	}
	return nil, errors.New("unsupported engine")
}

func parseFile(path string, parse func([]byte) []Message) ([]Message, error) {
	file, err := os.Open(path)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	defer file.Close()
	var out []Message
	scanner := bufio.NewScanner(file)
	scanner.Buffer(make([]byte, 0, 64<<10), maxLineBytes)
	for scanner.Scan() {
		out = append(out, parse(scanner.Bytes())...)
	}
	if err := scanner.Err(); err != nil && len(out) == 0 {
		return nil, err
	}
	if len(out) > maxMessages {
		out = out[len(out)-maxMessages:]
	}
	return out, nil
}

func clip(text string) string {
	text = strings.TrimSpace(text)
	if len(text) > maxTextPerMessage {
		return text[:maxTextPerMessage] + "… [cortado]"
	}
	return text
}

type claudeLine struct {
	Type      string `json:"type"`
	IsMeta    bool   `json:"isMeta"`
	Timestamp string `json:"timestamp"`
	Message   struct {
		Role    string          `json:"role"`
		Content json.RawMessage `json:"content"`
	} `json:"message"`
}

type block struct {
	Type    string          `json:"type"`
	Text    string          `json:"text"`
	Name    string          `json:"name"`
	Input   json.RawMessage `json:"input"`
	Content json.RawMessage `json:"content"`
}

func parseClaudeLine(raw []byte) []Message {
	var line claudeLine
	if json.Unmarshal(raw, &line) != nil || line.IsMeta || (line.Type != "user" && line.Type != "assistant") {
		return nil
	}
	var text string
	if json.Unmarshal(line.Message.Content, &text) == nil {
		return one(line.Type, text, line.Timestamp)
	}
	var blocks []block
	if json.Unmarshal(line.Message.Content, &blocks) != nil {
		return nil
	}
	var out []Message
	for _, item := range blocks {
		switch item.Type {
		case "text":
			out = append(out, one(line.Type, item.Text, line.Timestamp)...)
		case "tool_use":
			out = append(out, call(item.Name, compact(item.Input), pathsIn(item.Input), line.Timestamp)...)
		case "tool_result":
			out = append(out, one("tool_result", toolText(item.Content), line.Timestamp)...)
		}
	}
	return out
}

func toolText(raw json.RawMessage) string {
	var text string
	if json.Unmarshal(raw, &text) == nil {
		return text
	}
	var blocks []block
	var parts []string
	if json.Unmarshal(raw, &blocks) == nil {
		for _, item := range blocks {
			if item.Type == "text" {
				parts = append(parts, item.Text)
			}
		}
	}
	return strings.Join(parts, "\n")
}

func compact(raw json.RawMessage) string {
	text := strings.TrimSpace(string(raw))
	if len(text) > 600 {
		text = text[:600] + "…"
	}
	return text
}

func call(tool, arguments string, files []string, at string) []Message {
	out := one("tool_call", strings.TrimSpace(tool+" "+arguments), at)
	if len(out) == 1 {
		out[0].Tool, out[0].Files = tool, files
	}
	return out
}

// pathsIn collects the file paths a tool call names, from the argument shapes both CLIs use.
func pathsIn(raw json.RawMessage) []string {
	var args map[string]json.RawMessage
	if json.Unmarshal(raw, &args) != nil {
		return nil
	}
	var out []string
	for _, key := range []string{"file_path", "path", "notebook_path", "filepath"} {
		var value string
		if json.Unmarshal(args[key], &value) == nil && value != "" {
			out = append(out, value)
		}
	}
	return out
}

func one(role, text, at string) []Message {
	text = clip(text)
	if text == "" || isInjected(text) {
		return nil
	}
	return []Message{{Role: role, Text: text, At: at}}
}

// isInjected drops context the CLI adds on its own (environment, permissions, slash-command plumbing).
func isInjected(text string) bool {
	for _, prefix := range []string{"<environment_context>", "<permissions", "<user_instructions>", "<command-name>", "<command-message>", "<local-command", "<system-reminder>", "Caveat:"} {
		if strings.HasPrefix(text, prefix) {
			return true
		}
	}
	return false
}

type codexLine struct {
	Type      string `json:"type"`
	Timestamp string `json:"timestamp"`
	Payload   struct {
		Type      string  `json:"type"`
		Role      string  `json:"role"`
		Content   []block `json:"content"`
		Name      string  `json:"name"`
		Arguments string  `json:"arguments"`
		Output    string  `json:"output"`
		Cwd       string  `json:"cwd"`
	} `json:"payload"`
}

func parseCodexLine(raw []byte) []Message {
	var line codexLine
	if json.Unmarshal(raw, &line) != nil || line.Type != "response_item" {
		return nil
	}
	switch line.Payload.Type {
	case "message":
		if line.Payload.Role != "user" && line.Payload.Role != "assistant" {
			return nil
		}
		var out []Message
		for _, item := range line.Payload.Content {
			out = append(out, one(line.Payload.Role, item.Text, line.Timestamp)...)
		}
		return out
	case "function_call", "custom_tool_call":
		return call(line.Payload.Name, line.Payload.Arguments, pathsIn(json.RawMessage(line.Payload.Arguments)), line.Timestamp)
	case "function_call_output", "custom_tool_call_output":
		return one("tool_result", line.Payload.Output, line.Timestamp)
	}
	return nil
}

func newestCodexSession(root, projectPath string) (string, error) {
	type candidate struct {
		path string
		mod  int64
	}
	var found []candidate
	_ = filepath.WalkDir(root, func(path string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() || !strings.HasPrefix(entry.Name(), "rollout-") || !strings.HasSuffix(entry.Name(), ".jsonl") {
			return nil
		}
		if info, infoErr := entry.Info(); infoErr == nil {
			found = append(found, candidate{path, info.ModTime().UnixNano()})
		}
		return nil
	})
	sort.Slice(found, func(i, j int) bool { return found[i].mod > found[j].mod })
	for _, item := range found {
		if sessionCwd(item.path) == projectPath {
			return item.path, nil
		}
	}
	return "", nil
}

func sessionCwd(path string) string {
	file, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer file.Close()
	scanner := bufio.NewScanner(file)
	scanner.Buffer(make([]byte, 0, 64<<10), maxLineBytes)
	if !scanner.Scan() {
		return ""
	}
	var line codexLine
	if json.Unmarshal(scanner.Bytes(), &line) != nil || line.Type != "session_meta" {
		return ""
	}
	return line.Payload.Cwd
}

// ReadSubagents summarises the subagents of a Claude Code session, which the CLI records apart from the
// main conversation (`<session>/subagents/agent-*.jsonl` with a `.meta.json` beside each). Codex records none.
func ReadSubagents(home, engine, account, sessionID, projectPath string) ([]Subagent, error) {
	if engine != "claude" {
		return nil, nil
	}
	if !accountPattern.MatchString(account) {
		return nil, errors.New("invalid account")
	}
	if !sessionPattern.MatchString(sessionID) {
		return nil, errors.New("invalid session id")
	}
	root := filepath.Join(home, ".claude")
	if account != "default" {
		root = filepath.Join(home, ".wharnex", "claude", account)
	}
	dir := filepath.Join(root, "projects", slugPattern.ReplaceAllString(projectPath, "-"), sessionID, "subagents")
	paths, _ := filepath.Glob(filepath.Join(dir, "agent-*.jsonl"))
	sort.Strings(paths)
	if len(paths) > maxSubagents {
		paths = paths[len(paths)-maxSubagents:]
	}
	var out []Subagent
	for _, path := range paths {
		messages, err := parseFile(path, parseClaudeLine)
		if err != nil || len(messages) == 0 {
			continue
		}
		agent := Subagent{ID: strings.TrimSuffix(strings.TrimPrefix(filepath.Base(path), "agent-"), ".jsonl")}
		var meta struct {
			Description string `json:"description"`
			AgentType   string `json:"agentType"`
			Finished    bool   `json:"finished"`
		}
		if raw, readErr := os.ReadFile(strings.TrimSuffix(path, ".jsonl") + ".meta.json"); readErr == nil && json.Unmarshal(raw, &meta) == nil {
			agent.Description, agent.Kind, agent.Finished = meta.Description, meta.AgentType, meta.Finished
		}
		for _, message := range messages {
			switch message.Role {
			case "user":
				if agent.Task == "" {
					agent.Task = message.Text
				}
			case "assistant":
				agent.Result = message.Text
			case "tool_call":
				agent.ToolCalls++
				for _, file := range message.Files {
					if !contains(agent.Files, file) {
						agent.Files = append(agent.Files, file)
					}
				}
			}
		}
		out = append(out, agent)
	}
	return out, nil
}

func contains(list []string, value string) bool {
	for _, item := range list {
		if item == value {
			return true
		}
	}
	return false
}
