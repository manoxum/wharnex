//go:build !windows && !linux

package projectstate

// No persisted filesystem identity is assumed on unsupported filesystems.
func filesystemIdentity(root string) string { return "" }
