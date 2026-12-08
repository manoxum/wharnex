//go:build windows

package buildhost

import "os"

// Windows has no access(2); the permission bits are advisory there, so a
// directory that can be opened is reported as accessible.
const (
	accessRead  = 4
	accessWrite = 2
	accessExec  = 1
)

func accessCheck(path string, _ uint32) error {
	_, err := os.Stat(path)
	return err
}
