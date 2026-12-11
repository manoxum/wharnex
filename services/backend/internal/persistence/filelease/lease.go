// Package filelease provides crash-released runtime ownership on a local filesystem.
package filelease

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"
)

type Lease struct {
	mu             sync.Mutex
	owner, serving *os.File
}

func open(path string) (*os.File, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, err
	}
	if info, err := os.Lstat(path); err == nil && (!info.Mode().IsRegular() || info.Mode()&os.ModeSymlink != 0) {
		return nil, fmt.Errorf("runtime lock must be a regular file")
	}
	return os.OpenFile(path, os.O_CREATE|os.O_RDWR, 0600)
}
func Acquire(ctx context.Context, path string, standby, handover func()) (*Lease, error) {
	owner, err := open(path + ".owner.lock")
	if err != nil {
		return nil, err
	}
	serving, err := open(path + ".serving.lock")
	if err != nil {
		owner.Close()
		return nil, err
	}
	lease := &Lease{owner: owner, serving: serving}
	held, notified, announced := false, false, false
	for {
		if !held {
			held, err = tryLock(serving)
			if err != nil {
				lease.Release()
				return nil, err
			}
		}
		if held {
			var owns bool
			owns, err = tryLock(owner)
			if err != nil {
				lease.Release()
				return nil, err
			}
			if owns {
				return lease, nil
			}
		}
		if !notified {
			notified = true
			if standby != nil {
				standby()
			}
		}
		if held && !announced {
			announced = true
			if handover != nil {
				handover()
			}
		}
		select {
		case <-ctx.Done():
			lease.Release()
			return nil, ctx.Err()
		case <-time.After(50 * time.Millisecond):
		}
	}
}
func (l *Lease) Drain(ctx context.Context) error {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.serving == nil {
		return nil
	}
	if err := unlock(l.serving); err != nil {
		return err
	}
	deadline := time.Now().Add(200 * time.Millisecond)
	for time.Now().Before(deadline) {
		held, err := tryLock(l.serving)
		if err != nil {
			return err
		}
		if !held {
			return nil
		}
		if err = unlock(l.serving); err != nil {
			return err
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(10 * time.Millisecond):
		}
	}
	return nil
}

// Lock files are never unlinked: replacing the inode would split ownership.
func (l *Lease) Release() {
	if l == nil {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.serving != nil {
		l.serving.Close()
		l.serving = nil
	}
	if l.owner != nil {
		l.owner.Close()
		l.owner = nil
	}
}
