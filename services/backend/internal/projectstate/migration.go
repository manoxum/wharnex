package projectstate

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

// Live runtimes hold absolute socket/history paths. Move only after shutdown.
func migrationReady(legacy string) error {
	for _, name := range []string{"run", "state", "self-evolution"} {
		info, err := os.Lstat(filepath.Join(legacy, name))
		if err == nil && !info.IsDir() {
			return fmt.Errorf("legacy runtime component must be a real directory: %s", name)
		}
		if err != nil && !os.IsNotExist(err) {
			return err
		}
	}
	statusFile := filepath.Join(legacy, "self-evolution", "status")
	if info, err := os.Lstat(statusFile); err == nil {
		if !info.Mode().IsRegular() || info.Size() > 32768 {
			return fmt.Errorf("invalid legacy self-evolution status")
		}
		data, err := os.ReadFile(statusFile)
		if err != nil {
			return err
		}
		phases := 0
		for _, line := range strings.Split(string(data), "\n") {
			if phase, ok := strings.CutPrefix(line, "phase="); ok {
				phases++
				switch phase {
				case "restarted", "rolled_back_runtime", "released":
				default:
					return fmt.Errorf("settle unfinished self-evolution before migrating project state")
				}
			}
		}
		if phases != 1 {
			return fmt.Errorf("invalid legacy self-evolution status")
		}
	} else if !os.IsNotExist(err) {
		return err
	}
	for _, relative := range []string{"run/coordinator.pid", "run/electron.pid", "state/terminald.pid"} {
		file := filepath.Join(legacy, relative)
		info, err := os.Lstat(file)
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() || info.Size() > 32 {
			return fmt.Errorf("invalid legacy runtime pid record: %s", file)
		}
		data, err := os.ReadFile(file)
		if err != nil {
			return err
		}
		pid, err := strconv.Atoi(strings.TrimSpace(string(data)))
		if err != nil || pid <= 0 {
			return fmt.Errorf("invalid legacy runtime pid record: %s", file)
		}
		if processAlive(pid) {
			return fmt.Errorf("stop Wharnex and its terminal service before migrating live project state: %s", legacy)
		}
	}
	return nil
}
