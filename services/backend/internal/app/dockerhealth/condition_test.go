package dockerhealth

import "testing"

func TestContainerLifecycleEvidence(t *testing.T) {
	for _, test := range []struct {
		name, status, policy, lifecycle, health string
		code                                    int
		expected                                bool
		condition                               string
	}{
		{name: "successful task", status: "exited", condition: "completed"},
		{name: "failed task", status: "exited", code: 1, condition: "error"},
		{name: "stopped service", status: "exited", policy: "always", expected: true, condition: "stopped"},
		{name: "persistent service", status: "running", policy: "unless-stopped", expected: true, condition: "running"},
		{name: "explicit task overrides policy", status: "exited", policy: "always", lifecycle: "task", condition: "completed"},
		{name: "explicit service", status: "exited", lifecycle: "service", expected: true, condition: "stopped"},
		{name: "unhealthy service", status: "running", health: "unhealthy", condition: "error"},
		{name: "retrying job", status: "restarting", policy: "on-failure", condition: "restarting"},
		{name: "unknown stopped", condition: "stopped"},
	} {
		t.Run(test.name, func(t *testing.T) {
			value := Inspection{}
			value.State.Status = test.status
			value.State.ExitCode = test.code
			value.State.Health.Status = test.health
			value.HostConfig.RestartPolicy.Name = test.policy
			value.Config.Labels = map[string]string{"io.wharnex.lifecycle": test.lifecycle}
			if got := ExpectedRunning(value); got != test.expected {
				t.Fatalf("expected running: %v, want %v", got, test.expected)
			}
			if got := Condition(value, "stopped"); got != test.condition {
				t.Fatalf("condition: %s, want %s", got, test.condition)
			}
		})
	}
}
