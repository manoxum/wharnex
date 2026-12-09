// Package containeridentity maps host identities to Linux runner identities.
package containeridentity

import "strconv"

// User preserves Unix ownership. Windows has no Unix IDs (-1), so Docker
// Desktop runners use an unprivileged Linux identity rather than invalid IDs.
func User(uid, gid int) string {
	if uid < 0 || gid < 0 {
		return "1000:1000"
	}
	return strconv.Itoa(uid) + ":" + strconv.Itoa(gid)
}
