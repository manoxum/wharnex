//go:build linux

package projectstate

import (
	"fmt"
	"golang.org/x/sys/unix"
	"os"
	"syscall"
)

func filesystemIdentity(root string) string {
	info, err := os.Stat(root)
	if err != nil {
		return ""
	}
	stat, ok := info.Sys().(*syscall.Stat_t)
	if !ok {
		return ""
	}
	var extended unix.Statx_t
	if unix.Statx(unix.AT_FDCWD, root, 0, unix.STATX_BTIME, &extended) != nil || extended.Mask&unix.STATX_BTIME == 0 {
		return ""
	}
	return fmt.Sprintf("unix:%d:%d:%d%09d", stat.Dev, stat.Ino, extended.Btime.Sec, extended.Btime.Nsec)
}
