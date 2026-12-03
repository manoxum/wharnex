// Package terminalowner resolves metadata only; it never attaches, executes or closes a terminal.
package terminalowner

import "path/filepath"

type Entry struct {
	ID, Root string
	PID      int
	Exited   bool
}

// Locate requires the exact shell registered by this daemon and one canonical project root.
func Locate(entries []Entry, root string, pid int) string {
	if pid < 2 || !filepath.IsAbs(root) || filepath.Clean(root) != root {
		return ""
	}
	match := ""
	for _, entry := range entries {
		if entry.PID != pid || entry.Root != root || entry.Exited {
			continue
		}
		if match != "" {
			return ""
		}
		match = entry.ID
	}
	return match
}
