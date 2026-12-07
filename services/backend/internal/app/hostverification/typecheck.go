package hostverification

import (
	"path"
	"strings"

	"kernl.local/harness/backend/internal/domain"
)

// DirectTypecheck limits pre-merge probes to a plan's local TypeScript compiler
// in check-only mode. Package scripts and arbitrary Node entry points can have
// write or rollout side effects and must never be replayed as a baseline probe.
func DirectTypecheck(command domain.CommandSpec) bool {
	args := command.Argv
	if command.Network || len(command.Stdin) != 0 || len(args) < 3 ||
		args[0] != "node" || strings.TrimPrefix(args[1], "./") != "node_modules/typescript/bin/tsc" {
		return false
	}
	noEmit := false
	for index := 2; index < len(args); index++ {
		switch args[index] {
		case "--noEmit":
			noEmit = true
		case "-p", "--project":
			index++
			if index >= len(args) || !typecheckConfigPath(args[index]) {
				return false
			}
		default:
			return false
		}
	}
	return noEmit
}

func typecheckConfigPath(value string) bool {
	clean := path.Clean(value)
	return !path.IsAbs(clean) && clean != ".." && !strings.HasPrefix(clean, "../") &&
		!strings.HasPrefix(value, "-") && !strings.Contains(value, "\\") && path.Ext(clean) == ".json"
}
