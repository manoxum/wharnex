//go:build !windows

package sandboxenv

import (
	"os"
	"syscall"
)

func diskUsage(path string) (total, free int64, err error) {
	var stat syscall.Statfs_t
	if err = syscall.Statfs(path, &stat); err != nil {
		return 0, 0, err
	}
	block := int64(stat.Bsize)
	return int64(stat.Blocks) * block, int64(stat.Bavail) * block, nil
}

// deviceID identifies the block device backing a path, so two candidate
// directories that live on the same disk are reported once.
func deviceID(path string) (uint64, bool) {
	info, err := os.Stat(path)
	if err != nil {
		return 0, false
	}
	stat, ok := info.Sys().(*syscall.Stat_t)
	if !ok {
		return 0, false
	}
	return uint64(stat.Dev), true
}
