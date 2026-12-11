// Package platformpty provides a native terminal for explicit human sessions.
package platformpty

import (
	"io"
	"os/exec"
	"sync"
	"time"
)

type Terminal struct {
	io.ReadWriteCloser
	resize  func(uint16, uint16) error
	pid     int
	cleanup func()
	once    sync.Once
}

func (t *Terminal) Write(data []byte) error {
	_, err := t.ReadWriteCloser.Write(data)
	return err
}

func (t *Terminal) PID() int                       { return t.pid }
func (t *Terminal) Resize(cols, rows uint16) error { return t.resize(cols, rows) }
func (t *Terminal) Close() error {
	var err error
	t.once.Do(func() {
		err = t.ReadWriteCloser.Close()
		if t.cleanup != nil {
			t.cleanup()
		}
	})
	return err
}

func Start(cmd *exec.Cmd, cols, rows uint16, cleanup func(), output func([]byte), exit func(int, error)) (*Terminal, error) {
	terminal, wait, err := start(cmd, cols, rows)
	if err != nil {
		if cleanup != nil {
			cleanup()
		}
		return nil, err
	}
	terminal.cleanup = cleanup
	readDone := make(chan struct{})
	go func() {
		defer close(readDone)
		buffer := make([]byte, 32*1024)
		for {
			n, err := terminal.Read(buffer)
			if n > 0 && output != nil {
				output(append([]byte(nil), buffer[:n]...))
			}
			if err != nil {
				return
			}
		}
	}()
	go func() {
		code, err := wait()
		select {
		case <-readDone:
		case <-time.After(time.Second):
		}
		_ = terminal.Close()
		if exit != nil {
			exit(code, err)
		}
	}()
	return terminal, nil
}
