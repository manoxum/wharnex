package dockerhealth

import "strings"

// Only runtime policy or an explicit lifecycle label establishes service intent.
func ExpectedRunning(value Inspection) bool {
	switch strings.ToLower(strings.TrimSpace(value.Config.Labels["io.wharnex.lifecycle"])) {
	case "task":
		return false
	case "service":
		return true
	}
	policy := strings.ToLower(value.HostConfig.RestartPolicy.Name)
	return policy == "always" || policy == "unless-stopped"
}

func Condition(value Inspection, fallback string) string {
	state := value.State
	status := strings.ToLower(strings.TrimSpace(state.Status))
	if status == "" {
		status = strings.ToLower(strings.TrimSpace(fallback))
	}
	if strings.TrimSpace(state.Error) != "" || state.OOMKilled || state.Dead || status == "dead" || (status == "exited" && state.ExitCode != 0) || state.Health.Status == "unhealthy" {
		return "error"
	}
	if state.Restarting || status == "restarting" {
		return "restarting"
	}
	if state.Paused || status == "paused" {
		return "paused"
	}
	if state.Running || status == "running" {
		return "running"
	}
	if status == "created" {
		return "created"
	}
	// A successful exit describes process completion, not inferred service intent.
	if state.Status == "exited" && state.ExitCode == 0 && !ExpectedRunning(value) {
		return "completed"
	}
	return "stopped"
}
