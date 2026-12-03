package clitranscript

import (
	"encoding/json"
	"time"
)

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
			if _, err := time.Parse(time.RFC3339Nano, out.LastActivityAt); err != nil {
				out.LastActivityAt = ""
			}
		}
		// Do not carry a lifetime across an uncached request or a different model.
		if line.Message.Model != out.Model || usage.CacheCreation+usage.CacheRead == 0 {
			break
		}
		// Mixed caches can partially expire after five minutes. Never promise a full hour.
		if usage.Buckets.FiveMins > 0 {
			ttl = cacheTTLShort
		} else if usage.Buckets.OneHour > 0 {
			ttl = cacheTTLExtended
		}
		if ttl != 0 || usage.CacheCreation > 0 {
			break
		}
	}
	if out == nil {
		return nil
	}
	out.CacheTTLSeconds = ttl
	return out
}
