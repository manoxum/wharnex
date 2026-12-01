package clitranscript

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"time"
)

// Usage is what a CLI session's own files say about its context window and prompt cache right now.
// CacheTTLSeconds is zero when the engine has no explicit cache lifetime (Codex caches automatically).
type Usage struct {
	Engine          string `json:"engine"`
	Model           string `json:"model,omitempty"`
	ContextTokens   int    `json:"context_tokens"`
	ContextWindow   int    `json:"context_window"`
	CacheReadTokens int    `json:"cache_read_tokens"`
	CacheTTLSeconds int    `json:"cache_ttl_seconds"`
	// LastActivityAt is when the cache was last written or read (RFC 3339), the start of its lifetime.
	LastActivityAt string `json:"last_activity_at,omitempty"`
	// LimitUsedPercent and LimitResetsAt describe the account allowance window when the CLI records it.
	LimitUsedPercent float64 `json:"limit_used_percent,omitempty"`
	LimitResetsAt    int64   `json:"limit_resets_at,omitempty"`
}

const (
	tailBytes        = 1 << 20
	defaultWindow    = 200_000
	extendedWindow   = 1_000_000
	cacheTTLShort    = 5 * 60
	cacheTTLExtended = 60 * 60
)

// ReadUsage reads only the tail of the session file, so polling it stays cheap on long sessions.
func ReadUsage(home, engine, account, sessionID, projectPath string) (*Usage, error) {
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
		lines, err := tailLines(filepath.Join(root, "projects", slugPattern.ReplaceAllString(projectPath, "-"), sessionID+".jsonl"))
		if err != nil || lines == nil {
			return nil, err
		}
		return claudeUsage(lines), nil
	case "codex":
		root := filepath.Join(home, ".codex")
		if account != "default" {
			root = filepath.Join(home, ".wharnex", "codex", account)
		}
		path, err := newestCodexSession(filepath.Join(root, "sessions"), projectPath)
		if err != nil || path == "" {
			return nil, err
		}
		lines, err := tailLines(path)
		if err != nil || lines == nil {
			return nil, err
		}
		return codexUsage(lines), nil
	}
	return nil, errors.New("unsupported engine")
}

// tailLines returns the complete lines of the last megabyte of a file, oldest first. A missing file is not an error.
func tailLines(path string) ([][]byte, error) {
	file, err := os.Open(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil {
		return nil, err
	}
	start := int64(0)
	if info.Size() > tailBytes {
		start = info.Size() - tailBytes
	}
	if _, err := file.Seek(start, io.SeekStart); err != nil {
		return nil, err
	}
	data, err := io.ReadAll(file)
	if err != nil {
		return nil, err
	}
	lines := bytes.Split(data, []byte("\n"))
	if start > 0 && len(lines) > 0 {
		lines = lines[1:] // the first line is cut mid-way
	}
	return lines, nil
}

type claudeUsageLine struct {
	Type      string `json:"type"`
	Timestamp string `json:"timestamp"`
	Message   struct {
		Model string `json:"model"`
		Usage *struct {
			Input         int `json:"input_tokens"`
			CacheCreation int `json:"cache_creation_input_tokens"`
			CacheRead     int `json:"cache_read_input_tokens"`
			Buckets       struct {
				OneHour  int `json:"ephemeral_1h_input_tokens"`
				FiveMins int `json:"ephemeral_5m_input_tokens"`
			} `json:"cache_creation"`
		} `json:"usage"`
	} `json:"message"`
}

func claudeUsage(lines [][]byte) *Usage {
	var out *Usage
	ttl := 0
	for index := len(lines) - 1; index >= 0; index-- {
		var line claudeUsageLine
		if len(lines[index]) == 0 || json.Unmarshal(lines[index], &line) != nil || line.Type != "assistant" || line.Message.Usage == nil {
			continue
		}
		usage := line.Message.Usage
		if out == nil {
			tokens := usage.Input + usage.CacheCreation + usage.CacheRead
			window := defaultWindow
			if tokens > defaultWindow {
				window = extendedWindow // a session past 200k can only be running with the extended window
			}
			out = &Usage{Engine: "claude", Model: line.Message.Model, ContextTokens: tokens, ContextWindow: window, CacheReadTokens: usage.CacheRead, LastActivityAt: line.Timestamp}
		}
		// The lifetime is the one the cache was written with, found on the most recent write.
		if usage.Buckets.OneHour > 0 {
			ttl = cacheTTLExtended
		} else if usage.Buckets.FiveMins > 0 {
			ttl = cacheTTLShort
		} else if usage.CacheCreation > 0 {
			ttl = cacheTTLShort
		}
		if ttl != 0 {
			break
		}
	}
	if out == nil {
		return nil
	}
	if ttl == 0 && out.CacheReadTokens > 0 {
		ttl = cacheTTLShort
	}
	out.CacheTTLSeconds = ttl
	return out
}

type codexUsageLine struct {
	Timestamp string `json:"timestamp"`
	Type      string `json:"type"`
	Payload   struct {
		Type string `json:"type"`
		Info *struct {
			Last struct {
				Input  int `json:"input_tokens"`
				Cached int `json:"cached_input_tokens"`
			} `json:"last_token_usage"`
			Window int `json:"model_context_window"`
		} `json:"info"`
		RateLimits *struct {
			Primary   *codexWindow `json:"primary"`
			Secondary *codexWindow `json:"secondary"`
		} `json:"rate_limits"`
	} `json:"payload"`
}

type codexWindow struct {
	UsedPercent float64 `json:"used_percent"`
	ResetsAt    int64   `json:"resets_at"`
}

func codexUsage(lines [][]byte) *Usage {
	for index := len(lines) - 1; index >= 0; index-- {
		var line codexUsageLine
		if len(lines[index]) == 0 || json.Unmarshal(lines[index], &line) != nil || line.Type != "event_msg" || line.Payload.Type != "token_count" || line.Payload.Info == nil {
			continue
		}
		out := &Usage{Engine: "codex", ContextTokens: line.Payload.Info.Last.Input, ContextWindow: line.Payload.Info.Window, CacheReadTokens: line.Payload.Info.Last.Cached, LastActivityAt: line.Timestamp}
		// The most constrained allowance window is the one that matters.
		if limits := line.Payload.RateLimits; limits != nil {
			for _, window := range []*codexWindow{limits.Primary, limits.Secondary} {
				if window != nil && window.UsedPercent >= out.LimitUsedPercent {
					out.LimitUsedPercent, out.LimitResetsAt = window.UsedPercent, window.ResetsAt
				}
			}
		}
		if _, err := time.Parse(time.RFC3339Nano, out.LastActivityAt); err != nil {
			out.LastActivityAt = ""
		}
		return out
	}
	return nil
}
