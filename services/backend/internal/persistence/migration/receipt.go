package migration

import (
	"encoding/json"
	"errors"
	"os"
)

// Receipt contains metadata only. It is the explicit cutover marker, never a DSN.
type Receipt struct {
	Version  int    `json:"version"`
	Verified bool   `json:"verified"`
	Report   Report `json:"report"`
}

func receiptFile(destination string, report Report) error {
	file, err := os.OpenFile(destination+".migration.json", os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return errors.New("verified database exists, but its migration receipt could not be created; keep the original database offline")
	}
	defer file.Close()
	if err = json.NewEncoder(file).Encode(Receipt{Version: 1, Verified: true, Report: report}); err != nil {
		return err
	}
	return file.Sync()
}
