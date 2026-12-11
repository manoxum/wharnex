package terminalcontainers

import (
	"path/filepath"
	"strings"
)

const Prefix = "wharnex-terminal-"

type dockerContainerInspection struct {
	ID     string `json:"Id"`
	Name   string `json:"Name"`
	Config struct {
		Labels map[string]string `json:"Labels"`
	} `json:"Config"`
	Mounts []struct {
		Source string `json:"Source"`
	} `json:"Mounts"`
}

func ownedInteractiveTerminalContainer(container dockerContainerInspection, ownerRoot, tempRoot string) bool {
	if !strings.HasPrefix(strings.TrimPrefix(strings.TrimSpace(container.Name), "/"), Prefix) {
		return false
	}
	ownerRoot = filepath.Clean(strings.TrimSpace(ownerRoot))
	if ownerRoot == "" || ownerRoot == "." {
		return false
	}
	labels := container.Config.Labels
	if labels != nil {
		// Docker Compose names the durable sidecar <project>-terminal-1, which
		// overlaps the transient wharnex-terminal-* sandbox prefix. Compose
		// ownership is authoritative: the backend must never reclaim a managed
		// service container as stale interactive-terminal residue.
		if strings.TrimSpace(labels["com.docker.compose.service"]) != "" {
			return false
		}
		labelRoot := strings.TrimSpace(labels["wharness.root"])
		role := strings.TrimSpace(labels["wharness.role"])
		if labelRoot != "" || role != "" {
			return role == "terminal" && filepath.Clean(labelRoot) == ownerRoot
		}
	}
	tempRoot = filepath.Clean(strings.TrimSpace(tempRoot))
	if tempRoot == "" || tempRoot == "." || !pathWithin(ownerRoot, tempRoot) {
		return false
	}
	for _, mount := range container.Mounts {
		if pathWithin(tempRoot, mount.Source) {
			return true
		}
	}
	return false
}

func pathWithin(base, candidate string) bool {
	base, err := filepath.Abs(filepath.Clean(strings.TrimSpace(base)))
	if err != nil {
		return false
	}
	candidate, err = filepath.Abs(filepath.Clean(strings.TrimSpace(candidate)))
	if err != nil {
		return false
	}
	relative, err := filepath.Rel(base, candidate)
	if err != nil {
		return false
	}
	return relative == "." || relative != ".." && !strings.HasPrefix(relative, ".."+string(filepath.Separator))
}
