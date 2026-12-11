package projectconfig

import (
	"fmt"
	"kernl.local/harness/backend/internal/projectstate"
	"os"
	"path/filepath"
)

func Ensure(root string) (Config, bool, error) {
	if _, err := projectstate.Ensure(root); err != nil {
		return Config{}, false, fmt.Errorf("prepare project state: %w", err)
	}
	filename := filepath.Join(root, FileName)
	if _, err := os.Stat(filename); err == nil {
		cfg, err := Load(root)
		return cfg, false, err
	} else if !os.IsNotExist(err) {
		return Config{}, false, fmt.Errorf("inspect %s: %w", FileName, err)
	}
	cfg := Default(root)
	if err := Save(root, cfg); err != nil {
		return Config{}, false, err
	}
	return cfg, true, nil
}
