package main

import (
	"context"
	"log"
	"os"
	"time"

	"kernl.local/harness/backend/internal/config"
	"kernl.local/harness/backend/internal/sandbox"
)

// newSandboxRunner builds the configured runner. With Docker, it also starts
// removing interactive-terminal containers a previous process left behind;
// that is only Docker CLI round trips, so it runs while the session store
// loads instead of after it, and ready() waits for it before anything can
// open a terminal. It must start only once this process owns the runtime:
// before that, the running backend's terminals are not stale.
func newSandboxRunner(cfg config.Config) (runner sandbox.Runner, ready func()) {
	if cfg.Sandbox == "local" {
		if !cfg.AllowLocalSandbox {
			log.Fatal("local sandbox refused: set HARNESS_ALLOW_LOCAL_SANDBOX=true only for trusted development")
		}
		return sandbox.NewLocalRunner(), func() {}
	}
	dockerRunner := sandbox.NewDockerRunnerWithDependencyCache(cfg.RunnerImage, cfg.DependencyCacheDir)
	done := make(chan struct{})
	go func() {
		defer close(done)
		began := time.Now()
		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		reclaimed, err := dockerRunner.ReclaimInteractiveTerminals(ctx, os.Getenv("WHARNESS_ROOT"), os.TempDir())
		if err != nil {
			log.Printf("stale interactive terminal reclaim failed: %v", err)
		} else if reclaimed > 0 {
			log.Printf("stale interactive terminal containers reclaimed: %d", reclaimed)
		}
		log.Printf("startup: stale interactive terminal reclaim took %s (concurrent)", time.Since(began).Round(time.Millisecond))
	}()
	return dockerRunner, func() { <-done }
}
