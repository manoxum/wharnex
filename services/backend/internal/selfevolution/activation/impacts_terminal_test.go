package activation

import (
	"strings"
	"testing"
)

func TestTerminalDaemonChangesActivateBackendAndTerminalOnly(t *testing.T) {
	impacts := FromPatches([]string{`diff --git a/services/backend/internal/sandbox/hostpty_bridge.go b/services/backend/internal/sandbox/hostpty_bridge.go
--- a/services/backend/internal/sandbox/hostpty_bridge.go
+++ b/services/backend/internal/sandbox/hostpty_bridge.go
@@ -1 +1 @@
-old
+new
`})
	if strings.Join(impacts, ",") != "backend,terminal" {
		t.Fatalf("terminal bridge patch impacts = %#v", impacts)
	}
}

func TestTerminalRuntimeSubdomainsActivateTheDurableSidecar(t *testing.T) {
	for _, path := range []string{
		"services/backend/internal/sandbox/terminalinit/shell.go",
		`services\backend\internal\sandbox\platformpty\windows.go`,
		"services/backend/internal/sandbox/platformpty/windows.go",
		"services/backend/internal/sandbox/terminalowner/native_reconnect.go",
		"services/backend/internal/sandbox/terminal_history_scope.go",
		"services/backend/internal/sandbox/hostshell/history.go",
		"services/backend/internal/sandbox/ptybridge/bridge.go",
		"services/backend/internal/sandbox/contracts/terminal.go",
	} {
		t.Run(path, func(t *testing.T) {
			if got := strings.Join(FromPaths([]string{path}), ","); got != "backend,terminal" {
				t.Fatalf("activation impacts = %s", got)
			}
		})
	}
}

func TestNonTerminalDependencyContractsDoNotRestartTheDurableSidecar(t *testing.T) {
	impacts := FromPaths([]string{"services/backend/internal/sandbox/contracts/dependencies.go"})
	if strings.Join(impacts, ",") != "backend" {
		t.Fatalf("dependency contract impacts = %#v", impacts)
	}
}
