package hostverification

import (
	"testing"

	"kernl.local/harness/backend/internal/domain"
)

const observedCgoUnavailableOutput = "go: -race requires cgo; enable cgo by setting CGO_ENABLED=1\n"

func TestUnsupportedHostGateClassification(t *testing.T) {
	raceGate := domain.CommandSpec{Argv: []string{"go", "test", "-race", "./..."}, Cwd: "services/backend"}
	for _, testCase := range []struct {
		name       string
		command    domain.CommandSpec
		result     domain.CommandResult
		want       bool
		wantReason string
	}{
		{
			name:       "cgo unavailable for a race build",
			command:    raceGate,
			result:     domain.CommandResult{ExitCode: 2, Stderr: observedCgoUnavailableOutput},
			want:       true,
			wantReason: UnsupportedToolchain,
		},
		{
			name:       "tool absent from the control container",
			command:    domain.CommandSpec{Argv: []string{"pytest", "-q"}, Cwd: "."},
			result:     domain.CommandResult{ExitCode: 127, Stderr: "sh: exec: pytest: not found\n"},
			want:       true,
			wantReason: UnsupportedMissingExecutable,
		},
		{
			// The whole risk of this classification is misreading a real
			// regression as an environment gap and letting it onto the host.
			name:    "genuine test regression",
			command: raceGate,
			result:  domain.CommandResult{ExitCode: 1, Stdout: "--- FAIL: TestApply (0.01s)\n    want 3, got 4\nFAIL\n"},
			want:    false,
		},
		{
			name:    "genuine data race detected",
			command: raceGate,
			result:  domain.CommandResult{ExitCode: 66, Stdout: "WARNING: DATA RACE\nRead at 0x00c0000140a0 by goroutine 8:\n"},
			want:    false,
		},
		{
			name:    "compile error in the merged result",
			command: raceGate,
			result:  domain.CommandResult{ExitCode: 1, Stderr: "./service.go:2784:6: undefined: unsupportedHostGates\n"},
			want:    false,
		},
	} {
		t.Run(testCase.name, func(t *testing.T) {
			gate, ok := ClassifyUnsupportedGate(testCase.command, testCase.result.ExitCode, testCase.result.Stderr)
			if ok != testCase.want {
				t.Fatalf("ClassifyUnsupportedGate ok = %t, want %t", ok, testCase.want)
			}
			if !ok {
				return
			}
			if gate.Reason != testCase.wantReason {
				t.Fatalf("reason = %q, want %q", gate.Reason, testCase.wantReason)
			}
			if gate.commandLine() == "" || gate.Diagnostic == "" {
				t.Fatalf("an unsupported gate must carry its argv and diagnostic: %+v", gate)
			}
		})
	}
}
