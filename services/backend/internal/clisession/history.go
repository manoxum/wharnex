package clisession

import (
	"crypto/rand"
	"os"
	"path/filepath"
)

func writeHistory(root *os.Root, target string, data []byte) error {
	temporary := filepath.Join(filepath.Dir(target), ".wharnex-transfer-"+rand.Text())
	file, err := root.OpenFile(temporary, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(temporary)
	_, err = file.Write(data)
	closeErr := file.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return root.Rename(temporary, target)
}
