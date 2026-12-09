//go:build !windows

package platformpty

import (
	"os/exec"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestInteractiveLifecycle(t *testing.T) {
	var mu sync.Mutex
	var output strings.Builder
	exited := make(chan int, 1)
	terminal, err := Start(exec.Command("/bin/sh"), 80, 24, nil, func(data []byte) { mu.Lock(); defer mu.Unlock(); output.Write(data) }, func(code int, _ error) { exited <- code })
	if err != nil {
		t.Fatal(err)
	}
	defer terminal.Close()
	if terminal.PID() <= 0 {
		t.Fatal("missing process identity")
	}
	if err := terminal.Resize(100, 30); err != nil {
		t.Fatal(err)
	}
	if err := terminal.Write([]byte("printf 'wharnex-pty-%s\\n' ready; exit 7\n")); err != nil {
		t.Fatal(err)
	}
	select {
	case code := <-exited:
		if code != 7 {
			t.Fatalf("exit = %d", code)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("terminal did not exit")
	}
	mu.Lock()
	defer mu.Unlock()
	if !strings.Contains(output.String(), "wharnex-pty-ready") {
		t.Fatalf("missing output: %q", output.String())
	}
}
