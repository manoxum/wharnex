package rollbackscript

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
)

func CaptureLifecycle(root, directory string) error {
	destinations := map[string]string{
		"self-restart.sh": "worker.sh",
		"start.sh":        "start-known-good.sh",
		"stop.sh":         "stop-known-good.sh",
		"stack.sh":        "stack-known-good.sh",
	}
	for _, name := range []string{"self-restart.sh", "start.sh", "stop.sh", "stack.sh"} {
		source := filepath.Join(root, "scripts", name)
		_, err := os.Stat(source)
		if err != nil {
			return fmt.Errorf("self-evolution lifecycle script %s unavailable: %w", name, err)
		}
		destination := filepath.Join(directory, destinations[name])
		if err := copyScript(source, destination); err != nil {
			return err
		}
		if err := os.Chmod(destination, 0o700); err != nil {
			return err
		}
	}
	return nil
}

func copyScript(source, destination string) error {
	input, err := os.Open(source)
	if err != nil {
		return err
	}
	defer input.Close()
	output, err := os.OpenFile(destination, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o700)
	if err != nil {
		return err
	}
	_, copyErr := io.Copy(output, input)
	closeErr := output.Close()
	if copyErr != nil {
		return copyErr
	}
	return closeErr
}
