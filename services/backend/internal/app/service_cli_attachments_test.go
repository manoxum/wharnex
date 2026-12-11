package app

import (
	"kernl.local/harness/backend/internal/projectstate"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWriteCLIAttachmentStaysUnderTheChatDirectory(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	root := t.TempDir()
	path, err := writeCLIAttachment(root, "chat-1", "../../etc/pass wd?.txt", []byte("hello"))
	if err != nil {
		t.Fatal(err)
	}
	canonical, err := projectstate.Ensure(root)
	if err != nil {
		t.Fatal(err)
	}
	prefix := filepath.Join(canonical, "cli-attachments", "chat-1") + string(filepath.Separator)
	if !strings.HasPrefix(path, prefix) || strings.Contains(strings.TrimPrefix(path, prefix), string(filepath.Separator)) {
		t.Fatalf("attachment escaped its directory: %s", path)
	}
	if got, _ := os.ReadFile(path); string(got) != "hello" {
		t.Fatalf("content mismatch: %q", got)
	}
}

func TestWriteCLIAttachmentRejectsBadInput(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	root := t.TempDir()
	for name, chat := range map[string]string{"empty chat": "", "traversal": "../x", "slash": "a/b"} {
		if _, err := writeCLIAttachment(root, chat, "a.txt", []byte("x")); err == nil {
			t.Fatalf("%s: chat id %q must be rejected", name, chat)
		}
	}
	if _, err := writeCLIAttachment(root, "c", "a.txt", nil); err == nil {
		t.Fatal("empty attachment must be rejected")
	}
	if _, err := writeCLIAttachment(root, "c", "a.txt", make([]byte, MaxCLIAttachmentBytes+1)); err == nil {
		t.Fatal("oversized attachment must be rejected")
	}
}

func TestWriteCLIAttachmentRejectsSymlinkedDirectory(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	root, outside := t.TempDir(), t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, ".harness"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(root, ".harness", "cli-attachments")); err != nil {
		t.Skip("symlinks unavailable")
	}
	if _, err := writeCLIAttachment(root, "c", "a.txt", []byte("x")); err == nil {
		t.Fatal("a symlinked attachment directory must be rejected")
	}
	if entries, _ := os.ReadDir(outside); len(entries) != 0 {
		t.Fatalf("nothing may be written outside the project: %v", entries)
	}
}

func testProjectState(t *testing.T, root string) string {
	t.Helper()
	state, err := projectstate.Ensure(root)
	if err != nil {
		t.Fatal(err)
	}
	return state
}
