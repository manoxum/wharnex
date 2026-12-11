//go:build !windows

package platformpty

import (
	"os"
	"os/exec"
)

type processFile struct {
	*os.File
	cmd *exec.Cmd
}

func (f *processFile) Close() error {
	err := f.File.Close()
	if f.cmd.Process != nil {
		_ = f.cmd.Process.Kill()
	}
	return err
}
