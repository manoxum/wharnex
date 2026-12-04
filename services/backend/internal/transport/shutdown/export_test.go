package shutdown

import "sync"

// ResetForTest restores the not-draining state between tests; the process
// never leaves draining in production.
func ResetForTest() {
	once = sync.Once{}
	draining = make(chan struct{})
}
