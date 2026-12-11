package transactionrecord

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

type PendingPlan struct {
	SessionID string `json:"session_id"`
	PlanID    string `json:"plan_id"`
}
type Metadata struct {
	TransactionID     string        `json:"transaction_id"`
	Root              string        `json:"root"`
	Plans             []PendingPlan `json:"plans"`
	ActivationImpacts []string      `json:"activation_impacts"`
	// PreTransactionSHA is the host's real Git HEAD at the moment this
	// transaction captured its source-file backups, when the host is a Git
	// repository. Rollback compares this against HEAD at rollback time to
	// detect an unrelated integration merge that landed on top of it — see
	// Transaction.Rollback.
	PreTransactionSHA string `json:"pre_transaction_sha,omitempty"`
}

func Read(dir string) (Metadata, error) {
	data, err := os.ReadFile(filepath.Join(dir, "transaction.json"))
	if err != nil {
		return Metadata{}, err
	}
	var metadata Metadata
	if err := json.Unmarshal(data, &metadata); err != nil {
		return Metadata{}, fmt.Errorf("read self-evolution transaction metadata: %w", err)
	}
	return metadata, nil
}

func Save(dir string, metadata Metadata) error {
	raw, err := json.MarshalIndent(metadata, "", "  ")
	if err != nil {
		return err
	}
	temp, err := os.CreateTemp(dir, ".transaction-*.json")
	if err != nil {
		return err
	}
	tempPath := temp.Name()
	defer os.Remove(tempPath)
	if err := temp.Chmod(0o600); err != nil {
		_ = temp.Close()
		return err
	}
	if _, err := temp.Write(append(raw, '\n')); err != nil {
		_ = temp.Close()
		return err
	}
	if err := temp.Sync(); err != nil {
		_ = temp.Close()
		return err
	}
	if err := temp.Close(); err != nil {
		return err
	}
	return os.Rename(tempPath, filepath.Join(dir, "transaction.json"))
}
