package testfixture

import (
	"path/filepath"
	"strings"
)

func SelfEvolutionFiles(state string) map[string]string {
	return map[string]string{
		"Makefile":                      "build-stage:\n\t@true\n",
		"scripts/start.sh":              "#!/usr/bin/env sh\nexit 0\n",
		"scripts/stop.sh":               "#!/usr/bin/env sh\nexit 0\n",
		"scripts/self-restart.sh":       "#!/usr/bin/env sh\nexit 0\n",
		"scripts/source-fingerprint.sh": "#!/usr/bin/env sh\nset -eu\nprintf 'built\\n' > " + shellPath(filepath.Join(state, "source-success.sha256")) + "\n",
		"scripts/stack.sh":              "#!/usr/bin/env sh\nexit 0\n",
		"services/backend/go.mod":       "module example.invalid/self-auto\n",
		"services/desktop/package.json": "{}\n",
		"auto.txt":                      "old\n",
	}
}
func shellPath(value string) string { return "'" + strings.ReplaceAll(value, "'", "'\"'\"'") + "'" }
