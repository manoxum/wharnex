package selfevolution

import (
	"encoding/json"
	"errors"
	"fmt"
	"kernl.local/harness/backend/internal/projectstate"
	"kernl.local/harness/backend/internal/selfevolution/activation"
	"kernl.local/harness/backend/internal/selfevolution/rollbackscript"
	"kernl.local/harness/backend/internal/selfevolution/sourcepaths"
	"kernl.local/harness/backend/internal/selfevolution/transactionrecord"
	"os"
	"path/filepath"
	"sort"
)

type sourceBackup = rollbackscript.Backup

// ErrTransactionMetadataMismatch marks retained self-evolution state whose
// transaction.json identity disagrees with the transaction referenced by status.
var ErrTransactionMetadataMismatch = errors.New("self-evolution transaction metadata does not match transaction")

type transactionMetadata = transactionrecord.Metadata

var buildGuardPaths = []string{
	"services/backend/go.mod",
	"services/backend/go.sum",
	"services/frontend/package.json",
	"services/frontend/package-lock.json",
	"services/webapp/package.json",
	"services/webapp/package-lock.json",
	"services/desktop/package.json",
	"services/desktop/package-lock.json",
}

func (tx Transaction) captureSource(patches []string) error {
	paths := map[string]struct{}{}
	for _, patch := range patches {
		for _, path := range sourcepaths.Patch(patch) {
			if sourcepaths.RuntimeOwned(path) {
				return fmt.Errorf("self-evolution refuses runtime-owned path %s", path)
			}
			paths[path] = struct{}{}
		}
	}
	if len(paths) == 0 {
		return errors.New("self-evolution patch did not expose any file paths")
	}
	for _, path := range buildGuardPaths {
		paths[path] = struct{}{}
	}
	backups, err := tx.readSourceBackups()
	if err != nil {
		return err
	}
	known := make(map[string]struct{}, len(backups))
	for _, backup := range backups {
		known[backup.Path] = struct{}{}
	}
	nextIndex := len(backups)
	for _, relative := range uniqueSorted(paths) {
		if _, exists := known[relative]; exists {
			continue
		}
		absolute, err := sourcepaths.Contained(tx.Root, relative)
		if err != nil {
			return err
		}
		info, err := os.Lstat(absolute)
		if errors.Is(err, os.ErrNotExist) {
			backups = append(backups, sourceBackup{Path: relative})
			known[relative] = struct{}{}
			continue
		}
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() {
			return fmt.Errorf("self-evolution refuses non-regular target %s", relative)
		}
		backupName := fmt.Sprintf("source/%04d.bin", nextIndex)
		nextIndex++
		if err := copyFile(absolute, filepath.Join(tx.Dir, backupName), info.Mode()); err != nil {
			return fmt.Errorf("backup %s: %w", relative, err)
		}
		backups = append(backups, sourceBackup{Path: relative, Existed: true, Backup: backupName, Mode: uint32(info.Mode().Perm())})
		known[relative] = struct{}{}
	}
	sort.Slice(backups, func(i, j int) bool { return backups[i].Path < backups[j].Path })
	data, err := json.MarshalIndent(backups, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(tx.Dir, "source-backup.json"), append(data, '\n'), 0o600); err != nil {
		return err
	}
	state, err := projectstate.Location(tx.Root)
	if err != nil {
		return err
	}
	return rollbackscript.Write(tx.RollbackScript, state, backups)
}

func (tx Transaction) readSourceBackups() ([]sourceBackup, error) {
	data, err := os.ReadFile(filepath.Join(tx.Dir, "source-backup.json"))
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var backups []sourceBackup
	if err := json.Unmarshal(data, &backups); err != nil {
		return nil, fmt.Errorf("read self-evolution source backup metadata: %w", err)
	}
	return backups, nil
}

func (tx Transaction) captureLifecycleScripts() error {
	return rollbackscript.CaptureLifecycle(tx.Root, tx.Dir)
}

func (tx Transaction) writeMetadata(sessionID, planID string) error {
	metadata := transactionMetadata{
		TransactionID:     tx.ID,
		Root:              tx.Root,
		Plans:             []PendingPlan{{SessionID: sessionID, PlanID: planID}},
		ActivationImpacts: append([]string{}, tx.ActivationImpacts...),
		PreTransactionSHA: tx.PreTransactionSHA,
	}
	return tx.saveMetadata(metadata)
}

func (tx Transaction) appendPendingPlan(sessionID, planID string) error {
	metadata, err := tx.readMetadata()
	if err != nil {
		return err
	}
	for _, pending := range metadata.Plans {
		if pending.SessionID == sessionID && pending.PlanID == planID {
			return nil
		}
	}
	metadata.Plans = append(metadata.Plans, PendingPlan{SessionID: sessionID, PlanID: planID})
	metadata.ActivationImpacts = activation.Merge(metadata.ActivationImpacts, tx.ActivationImpacts)
	return tx.saveMetadata(metadata)
}

// RemoveExtensionPlan rolls back only the membership appended while preparing
// an extension that failed before any host mutation. Source backups captured
// for new paths are intentionally retained: they still describe the original
// batch baseline and are safe/useful if a later extension touches those paths.
func (tx Transaction) RemoveExtensionPlan(sessionID, planID string) error {
	if !tx.Extended || !tx.ExtensionAddedPlan {
		return nil
	}
	metadata, err := tx.readMetadata()
	if err != nil {
		return err
	}
	kept := metadata.Plans[:0]
	for _, pending := range metadata.Plans {
		if pending.SessionID == sessionID && pending.PlanID == planID {
			continue
		}
		kept = append(kept, pending)
	}
	metadata.Plans = kept
	return tx.saveMetadata(metadata)
}

func (tx Transaction) PendingPlans() ([]PendingPlan, error) {
	metadata, err := tx.readMetadata()
	if err != nil {
		return nil, err
	}
	return append([]PendingPlan(nil), metadata.Plans...), nil
}

func (tx Transaction) readMetadata() (transactionMetadata, error) {
	metadata, err := tx.readMetadataUnchecked()
	if err != nil {
		return transactionMetadata{}, err
	}
	if metadata.TransactionID != tx.ID || metadata.Root != tx.Root {
		return transactionMetadata{}, fmt.Errorf("%w: metadata transaction=%s root=%s, expected transaction=%s root=%s", ErrTransactionMetadataMismatch, metadata.TransactionID, metadata.Root, tx.ID, tx.Root)
	}
	return metadata, nil
}

func (tx Transaction) readMetadataUnchecked() (transactionMetadata, error) {
	return transactionrecord.Read(tx.Dir)
}
func (tx Transaction) saveMetadata(metadata transactionMetadata) error {
	return transactionrecord.Save(tx.Dir, metadata)
}
