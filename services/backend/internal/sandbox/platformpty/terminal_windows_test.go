package platformpty

import (
	"os"
	"os/exec"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestWindowsConPTY(t *testing.T) {
	var mu sync.Mutex
	var output strings.Builder
	exited := make(chan int, 1)
	cmd := exec.Command(os.Getenv("COMSPEC"), "/d", "/q")
	cmd.Dir = t.TempDir()
	cmd.Env = os.Environ()
	terminal, err := Start(cmd, 80, 24, nil, func(data []byte) { mu.Lock(); defer mu.Unlock(); output.Write(data) }, func(code int, _ error) { exited <- code })
	if err != nil {
		t.Fatal(err)
	}
	defer terminal.Close()
	if err := terminal.Resize(100, 30); err != nil {
		t.Fatal(err)
	}
	if err := terminal.Write([]byte("echo wharnex-conpty & exit /b 0\r\n")); err != nil {
		t.Fatal(err)
	}
	select {
	case code := <-exited:
		if code != 0 {
			t.Fatalf("exit = %d", code)
		}
	case <-time.After(10 * time.Second):
		t.Fatal("ConPTY did not exit")
	}
	mu.Lock()
	defer mu.Unlock()
	if !strings.Contains(output.String(), "wharnex-conpty") {
		t.Fatal("missing ConPTY output")
	}
}
