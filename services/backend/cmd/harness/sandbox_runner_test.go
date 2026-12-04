package main

import (
	"testing"
	"time"

	"kernl.local/harness/backend/internal/config"
	"kernl.local/harness/backend/internal/sandbox"
)

func TestSandboxRunnerReadyWaitsForTheConcurrentReclaimOnly(t *testing.T) {
	runner, ready := newSandboxRunner(config.Config{Sandbox: "local", AllowLocalSandbox: true})
	if _, ok := runner.(*sandbox.LocalRunner); !ok {
		t.Fatalf("local sandbox built %T", runner)
	}
	ready()

	// Without a Docker CLI the reclaim fails at once; ready must still return
	// (startup logs the failure) rather than block the backend from serving.
	t.Setenv("PATH", t.TempDir())
	t.Setenv("WHARNESS_ROOT", t.TempDir())
	runner, ready = newSandboxRunner(config.Config{Sandbox: "docker"})
	if _, ok := runner.(*sandbox.DockerRunner); !ok {
		t.Fatalf("docker sandbox built %T", runner)
	}
	done := make(chan struct{})
	go func() { ready(); close(done) }()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Fatal("ready blocked on a reclaim that cannot run")
	}
}
