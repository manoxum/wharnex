package verification

import (
	"fmt"
	"sort"
	"strings"

	"kernl.local/harness/backend/internal/domain"
)

// CompareTypeScriptOutput accepts complete, plain compiler diagnostics only.
// Compiler detail lines distinguish errors that share the same short heading.
func CompareTypeScriptOutput(baseline, candidate domain.CommandResult) (introduced, existing []string, comparable bool) {
	before, ok := completeTypeScriptDiagnostics(baseline)
	if !ok {
		return nil, nil, false
	}
	after, ok := completeTypeScriptDiagnostics(candidate)
	if !ok {
		return nil, nil, false
	}
	for key, count := range after {
		if before[key] > 0 {
			existing = append(existing, key)
		}
		if count > before[key] {
			introduced = append(introduced, key)
		}
	}
	sort.Strings(introduced)
	sort.Strings(existing)
	return introduced, existing, true
}

func completeTypeScriptDiagnostics(result domain.CommandResult) (map[string]int, bool) {
	stderr := strings.TrimSpace(result.Stderr)
	if stderr != "" && stderr != fmt.Sprintf("exit status %d", result.ExitCode) {
		return nil, false
	}
	lines := strings.Split(strings.ReplaceAll(strings.TrimSpace(result.Stdout), "\r\n", "\n"), "\n")
	diagnostics := make(map[string]int)
	var current string
	for _, line := range lines {
		if parts := typescriptDiagnostic.FindStringSubmatch(line); parts != nil {
			if current != "" {
				diagnostics[current]++
			}
			current = strings.TrimSpace(parts[1]) + ": " + parts[2] + " " + strings.TrimSpace(parts[3])
			continue
		}
		if current == "" || !strings.HasPrefix(line, "  ") || strings.TrimSpace(line) == "" {
			return nil, false
		}
		current += "\n" + line
	}
	if current == "" {
		return nil, false
	}
	diagnostics[current]++
	return diagnostics, true
}
