package indexwait

import (
	"context"
	"errors"
	"os/exec"
	"testing"
)

func TestRetryRecognizesOnlyIndexContention(t *testing.T) {
	for _, test := range []struct {
		output string
		want   bool
	}{
		{"fatal: Unable to create .git/index.lock: File exists", true},
		{"Another Git process seems to be running", true},
		{"permission denied: .git/objects", false},
		{"merge conflict in source.go", false},
	} {
		if got := isIndexLockContention(test.output); got != test.want {
			t.Fatalf("contention(%q)=%v, want %v", test.output, got, test.want)
		}
	}
}

func TestCancelledCommandDoesNotEnterTheContentionWait(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git unavailable")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := Run(ctx, t.TempDir(), "status"); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelled command = %v", err)
	}
}
