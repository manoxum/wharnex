//go:build !windows

package platformpty

import (
	"os/exec"

	"github.com/creack/pty"
)

func start(cmd *exec.Cmd, cols, rows uint16) (*Terminal, func() (int, error), error) {
	file, err := pty.StartWithSize(cmd, &pty.Winsize{Cols: cols, Rows: rows})
	if err != nil {
		return nil, nil, err
	}
	terminal := &Terminal{ReadWriteCloser: file, pid: cmd.Process.Pid}
	terminal.resize = func(cols, rows uint16) error { return pty.Setsize(file, &pty.Winsize{Cols: cols, Rows: rows}) }
	// Closing a PTY must also terminate its child.
	terminal.ReadWriteCloser = &processFile{File: file, cmd: cmd}
	return terminal, func() (int, error) {
		err := cmd.Wait()
		code := 0
		if err != nil {
			code = -1
			if cmd.ProcessState != nil {
				code = cmd.ProcessState.ExitCode()
			}
		}
		return code, err
	}, nil
}
