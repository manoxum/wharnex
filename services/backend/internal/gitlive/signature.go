package gitlive

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"

	"kernl.local/harness/backend/internal/hostrepo"
)

// Snapshot fingerprints the Git state shown by the project UI. Only digests
// cross the stream boundary; paths, diff text, and local contents stay here.
// A failed repository is omitted and retried on the next sample.
func Snapshot(ctx context.Context, projectPath string) (map[string][32]byte, error) {
	units, err := hostrepo.InspectUnits(ctx, projectPath)
	if err != nil {
		return nil, fmt.Errorf("inspect Git repositories: %w", err)
	}
	signatures := make(map[string][32]byte, len(units.List))
	for _, unit := range units.List {
		if !unit.Integrable() {
			continue
		}
		working, err := hostrepo.Working(ctx, unit.Root)
		if err != nil {
			continue
		}
		refs, err := hostrepo.RefsSignature(ctx, unit.Root)
		if err != nil {
			continue
		}
		payload, err := json.Marshal(struct {
			Head    string
			Branch  string
			Working [32]byte
			Refs    [32]byte
		}{unit.Topology.HeadSHA, unit.Topology.Branch, working.ContentSignature(unit.Root), refs})
		if err == nil {
			signatures[unit.Path] = sha256.Sum256(payload)
		}
	}
	return signatures, nil
}

// Changed reports only repositories whose state appeared or changed. A
// removed repository invalidates the root inventory as well.
func Changed(before, after map[string][32]byte) []string {
	var changed []string
	for path, signature := range after {
		if previous, ok := before[path]; !ok || previous != signature {
			changed = append(changed, path)
		}
	}
	for path := range before {
		if _, ok := after[path]; !ok {
			changed = append(changed, path)
		}
	}
	return changed
}
