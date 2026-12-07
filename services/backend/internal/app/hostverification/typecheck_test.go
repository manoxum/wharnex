package hostverification

import (
	"testing"

	"kernl.local/harness/backend/internal/domain"
)

func TestDirectTypecheckLimitsBaselineCommands(t *testing.T) {
	for _, tt := range []struct {
		name string
		argv []string
		want bool
	}{
		{"local no-emit compiler", []string{"node", "./node_modules/typescript/bin/tsc", "-p", "tsconfig.app.json", "--noEmit"}, true},
		{"compiler with optional project omitted", []string{"node", "node_modules/typescript/bin/tsc", "--noEmit"}, true},
		{"build script", []string{"npm", "run", "typecheck"}, false},
		{"arbitrary program", []string{"node", "tools/tsc.js", "--noEmit"}, false},
		{"emit enabled", []string{"node", "node_modules/typescript/bin/tsc", "-p", "tsconfig.json"}, false},
		{"external config", []string{"node", "node_modules/typescript/bin/tsc", "--noEmit", "-p", "../tsconfig.json"}, false},
		{"build mode", []string{"node", "node_modules/typescript/bin/tsc", "--noEmit", "--build"}, false},
		{"missing project", []string{"node", "node_modules/typescript/bin/tsc", "--noEmit", "-p"}, false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			if got := DirectTypecheck(domain.CommandSpec{Argv: tt.argv}); got != tt.want {
				t.Fatalf("DirectTypecheck(%v) = %t, want %t", tt.argv, got, tt.want)
			}
		})
	}
}
