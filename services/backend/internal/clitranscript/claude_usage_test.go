package clitranscript

import (
	"fmt"
	"testing"
)

func TestClaudeCacheRequiresEvidence(t *testing.T) {
	row := func(model string, created, read, hour, short int, at string) []byte {
		return []byte(fmt.Sprintf(`{"type":"assistant","timestamp":%q,"message":{"model":%q,"usage":{"input_tokens":12,"cache_creation_input_tokens":%d,"cache_read_input_tokens":%d,"cache_creation":{"ephemeral_1h_input_tokens":%d,"ephemeral_5m_input_tokens":%d}}}}`, at, model, created, read, hour, short))
	}
	at := "2026-12-03T10:00:00Z"
	hour := row("sonnet", 1000, 0, 1000, 0, at)
	hit := row("sonnet", 0, 1000, 0, 0, at)
	uncached := row("sonnet", 0, 0, 0, 0, at)
	cases := []struct {
		name  string
		lines [][]byte
		ttl   int
	}{
		{"read refreshes known lifetime", [][]byte{hour, hit}, 3600},
		{"mixed buckets expire partially at five minutes", [][]byte{row("sonnet", 2000, 0, 1000, 1000, at)}, 300},
		{"uncached response cannot renew cache", [][]byte{hour, uncached}, 0},
		{"cannot inherit across uncached response", [][]byte{hour, uncached, hit}, 0},
		{"cannot inherit across models", [][]byte{hour, row("opus", 0, 1000, 0, 0, at)}, 0},
		{"tail without write has unknown lifetime", [][]byte{hit}, 0},
		{"write without buckets has unknown lifetime", [][]byte{hour, row("sonnet", 1000, 0, 0, 0, at)}, 0},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := claudeUsage(tc.lines)
			if got == nil || got.CacheTTLSeconds != tc.ttl {
				t.Fatalf("usage: %+v, want TTL %d", got, tc.ttl)
			}
		})
	}
	got := claudeUsage([][]byte{row("sonnet", 1000, 0, 1000, 0, "invalid")})
	if got.LastActivityAt != "" {
		t.Fatalf("invalid cache timestamp: %+v", got)
	}
}
