package platformpty

import (
	"context"
	"fmt"
	"os/exec"
	"strings"
	"syscall"

	"github.com/UserExistsError/conpty"
)

func start(cmd *exec.Cmd, cols, rows uint16) (*Terminal, func() (int, error), error) {
	if !conpty.IsConPtyAvailable() {
		return nil, nil, fmt.Errorf("human terminals require Windows 10 version 1809 or later (ConPTY)")
	}
	args := make([]string, len(cmd.Args))
	for i, arg := range cmd.Args {
		args[i] = syscall.EscapeArg(arg)
	}
	console, err := conpty.Start(strings.Join(args, " "), conpty.ConPtyDimensions(int(cols), int(rows)), conpty.ConPtyWorkDir(cmd.Dir), conpty.ConPtyEnv(cmd.Env))
	if err != nil {
		return nil, nil, fmt.Errorf("start Windows terminal: %w", err)
	}
	terminal := &Terminal{ReadWriteCloser: console, pid: console.Pid()}
	terminal.resize = func(cols, rows uint16) error { return console.Resize(int(cols), int(rows)) }
	return terminal, func() (int, error) {
		code, err := console.Wait(context.Background())
		return int(code), err
	}, nil
}
