//go:build windows

package main

import (
	"os/exec"
	"strconv"
	"syscall"
)

const createNoWindow = 0x08000000

func prepare(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: createNoWindow | syscall.CREATE_NEW_PROCESS_GROUP, HideWindow: true}
}

// Windows não tem SIGTERM para processos de consola: serviços sem comando "stop" próprio são terminados.
func terminate(c *exec.Cmd) { kill(c) }

// kill termina o processo e os descendentes (taskkill /T).
func kill(c *exec.Cmd) {
	if c.Process == nil {
		return
	}
	t := exec.Command("taskkill", "/PID", strconv.Itoa(c.Process.Pid), "/T", "/F")
	prepare(t)
	if t.Run() != nil {
		c.Process.Kill()
	}
}
