package terminalcontainers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os/exec"
	"strings"
)

// ReclaimInteractiveTerminals removes terminal containers left behind by a
// previous backend process for the same Wharnex checkout. New containers carry
// explicit ownership labels; legacy containers are accepted only when their
// workspace bind mount lives under this checkout's private TMPDIR.
func Reclaim(ctx context.Context, ownerRoot, tempRoot string) (int, error) {
	ownerRoot = strings.TrimSpace(ownerRoot)
	if ownerRoot == "" {
		return 0, nil
	}
	if _, err := exec.LookPath("docker"); err != nil {
		return 0, errors.New("docker CLI not found while reclaiming interactive terminals")
	}
	list := exec.CommandContext(ctx, "docker", "ps", "-aq", "--filter", "name="+Prefix)
	rawIDs, err := list.Output()
	if err != nil {
		return 0, fmt.Errorf("list interactive terminal containers: %w", err)
	}
	ids := strings.Fields(string(rawIDs))
	if len(ids) == 0 {
		return 0, nil
	}
	inspectArgs := append([]string{"inspect"}, ids...)
	rawInspect, err := exec.CommandContext(ctx, "docker", inspectArgs...).Output()
	if err != nil {
		return 0, fmt.Errorf("inspect interactive terminal containers: %w", err)
	}
	var containers []dockerContainerInspection
	if err := json.Unmarshal(rawInspect, &containers); err != nil {
		return 0, fmt.Errorf("decode interactive terminal container inspection: %w", err)
	}
	reclaimed := 0
	var reclaimErr error
	for _, container := range containers {
		if !ownedInteractiveTerminalContainer(container, ownerRoot, tempRoot) {
			continue
		}
		if output, err := exec.CommandContext(ctx, "docker", "rm", "-f", container.ID).CombinedOutput(); err != nil {
			reclaimErr = errors.Join(reclaimErr, fmt.Errorf("remove stale terminal container %s: %w: %s", container.ID, err, strings.TrimSpace(string(output))))
			continue
		}
		reclaimed++
	}
	return reclaimed, reclaimErr
}
