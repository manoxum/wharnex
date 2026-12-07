package hostverification

import "strings"

// SWCBindingUnavailable recognizes the loader's own terminal error and stack
// frame. Its caller can retain the candidate for local dependency recovery.
func SWCBindingUnavailable(stdout, stderr string) bool {
	output := strings.ReplaceAll(stdout + "\n" + stderr, `\`, "/")
	return strings.Contains(output, "Error: Failed to load native binding") &&
		strings.Contains(output, "/node_modules/@swc/core/binding.js:")
}
