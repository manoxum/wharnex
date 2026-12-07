package verification

import (
	"testing"

	"kernl.local/harness/backend/internal/domain"
)

func TestCompareTypeScriptOutputRequiresCompleteDiagnostics(t *testing.T) {
	const diagnostic = "src/App.tsx(12,1): error TS2769: No overload matches this call.\n  Existing detail."
	baseline := domain.CommandResult{Stdout: diagnostic, ExitCode: 2, Stderr: "exit status 2"}
	for _, test := range []struct {
		name       string
		stdout     string
		stderr     string
		comparable bool
		introduced int
	}{
		{"same failure", diagnostic, "", true, 0},
		{"new instance of same error", diagnostic + "\n" + diagnostic, "", true, 1},
		{"compiler configuration error", diagnostic + "\nerror TS5058: The specified path does not exist.", "", false, 0},
		{"truncated diagnostics", diagnostic + "\n…[truncated]", "", false, 0},
		{"additional stderr", diagnostic, "uncaught exception", false, 0},
	} {
		t.Run(test.name, func(t *testing.T) {
			introduced, _, comparable := CompareTypeScriptOutput(baseline, domain.CommandResult{Stdout: test.stdout, Stderr: test.stderr, ExitCode: 2})
			if comparable != test.comparable || len(introduced) != test.introduced {
				t.Fatalf("comparable=%t introduced=%v", comparable, introduced)
			}
		})
	}
}
