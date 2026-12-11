package projectopening

import (
	"os"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/projectstate"
)

// Load restores the persisted conversation and initializes an available project.
// Archives remain readable when the original project is no longer on disk.
func Load(id string, get func(string) (domain.Session, error), reconcile func()) (domain.Session, error) {
	reconcile()
	item, err := get(id)
	if err != nil {
		return item, err
	}
	if item.ProjectPath == "" {
		return item, nil
	}
	if info, err := os.Stat(item.ProjectPath); os.IsNotExist(err) || err == nil && !info.IsDir() {
		return item, nil
	} else if err != nil {
		return item, err
	}
	if _, err := projectstate.Ensure(item.ProjectPath); err != nil {
		return item, err
	}
	return item, nil
}
