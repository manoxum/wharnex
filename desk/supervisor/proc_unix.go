//go:build !windows

package main

import (
	"os/exec"
	"syscall"
)

// prepare põe o filho no seu próprio grupo: o Ctrl+C do terminal não o atinge antes do supervisor.
func prepare(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{Setpgid: true} }

// terminate pede ao processo (e ao seu grupo) que termine (SIGTERM).
func terminate(c *exec.Cmd) {
	if c.Process == nil {
		return
	}
	if syscall.Kill(-c.Process.Pid, syscall.SIGTERM) != nil {
		c.Process.Signal(syscall.SIGTERM)
	}
}

func kill(c *exec.Cmd) {
	if c.Process == nil {
		return
	}
	if syscall.Kill(-c.Process.Pid, syscall.SIGKILL) != nil {
		c.Process.Kill()
	}
}
