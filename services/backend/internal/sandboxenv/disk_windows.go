//go:build windows

package sandboxenv

import (
	"syscall"
	"unsafe"
)

func diskUsage(path string) (total, free int64, err error) {
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return 0, 0, err
	}
	var avail, tot, totFree uint64
	proc := syscall.NewLazyDLL("kernel32.dll").NewProc("GetDiskFreeSpaceExW")
	r, _, callErr := proc.Call(uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(&avail)), uintptr(unsafe.Pointer(&tot)), uintptr(unsafe.Pointer(&totFree)))
	if r == 0 {
		return 0, 0, callErr
	}
	return int64(tot), int64(avail), nil
}

// No device identifier on Windows: every candidate is reported.
func deviceID(string) (uint64, bool) { return 0, false }
