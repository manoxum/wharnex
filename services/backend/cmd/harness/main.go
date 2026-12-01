package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/artifactstore"
	"kernl.local/harness/backend/internal/audit"
	"kernl.local/harness/backend/internal/config"
	contextbundle "kernl.local/harness/backend/internal/contextbundle"
	"kernl.local/harness/backend/internal/orchestrator"
	"kernl.local/harness/backend/internal/pendingcommit"
	"kernl.local/harness/backend/internal/planner"
	"kernl.local/harness/backend/internal/planner/manual"
	openaiadapter "kernl.local/harness/backend/internal/planner/openai"
	"kernl.local/harness/backend/internal/policy"
	"kernl.local/harness/backend/internal/remoteinput"
	"kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandboxenv"
	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/transport/httpapi"
	"kernl.local/harness/backend/internal/tunneldaemon"
)

func main() {
	stopDiagnostics := configureRuntimeDiagnostics()
	defer stopDiagnostics()
	cfg := config.Load()
	startup := newStartupTimer()
	if cfg.DatabaseURL == "" {
		log.Fatal("HARNESS_DATABASE_URL is required; start Wharnex with the canonical Docker-backed lifecycle")
	}
	storeCtx, storeCancel := context.WithTimeout(context.Background(), 30*time.Second)
	store, err := session.NewPostgresStore(storeCtx, cfg.DatabaseURL, cfg.StateFile)
	storeCancel()
	if err != nil {
		log.Fatalf("session store: %v", err)
	}
	defer store.Close()
	startup.phase("session store")
	orchestratorCtx, orchestratorCancel := context.WithTimeout(context.Background(), 30*time.Second)
	orchestratorStore, err := orchestrator.NewPostgresStore(orchestratorCtx, cfg.DatabaseURL)
	orchestratorCancel()
	if err != nil {
		log.Fatalf("orchestrator store: %v", err)
	}
	defer orchestratorStore.Close()
	startup.phase("orchestrator store")
	bus := audit.NewPersistentBus(store)
	stopOperationalLog := configureOperationalLog(store, bus)
	defer stopOperationalLog()
	builder := contextbundle.NewBuilder(cfg.MaxContextBytes, cfg.MaxBundleBytes)
	policies := policy.NewEngine()

	var p planner.Planner
	switch cfg.Planner {
	case "openai":
		if cfg.OpenAIAPIKey == "" {
			log.Fatal("HARNESS_PLANNER=openai requires OPENAI_API_KEY")
		}
		p = openaiadapter.New(cfg.OpenAIAPIKey, cfg.OpenAIModel, cfg.OpenAIBaseURL)
	default:
		p = manual.New()
	}

	var runner sandbox.Runner
	if cfg.Sandbox == "local" {
		if !cfg.AllowLocalSandbox {
			log.Fatal("local sandbox refused: set HARNESS_ALLOW_LOCAL_SANDBOX=true only for trusted development")
		}
		runner = sandbox.NewLocalRunner()
	} else {
		dockerRunner := sandbox.NewDockerRunnerWithDependencyCache(cfg.RunnerImage, cfg.DependencyCacheDir)
		runner = dockerRunner
		reclaimCtx, reclaimCancel := context.WithTimeout(context.Background(), 15*time.Second)
		reclaimed, reclaimErr := dockerRunner.ReclaimInteractiveTerminals(reclaimCtx, os.Getenv("WHARNESS_ROOT"), os.TempDir())
		reclaimCancel()
		if reclaimErr != nil {
			log.Printf("stale interactive terminal reclaim failed: %v", reclaimErr)
		} else if reclaimed > 0 {
			log.Printf("stale interactive terminal containers reclaimed: %d", reclaimed)
		}
	}

	startup.phase("sandbox runner")
	service := app.NewService(store, bus, builder, p, policies, runner)
	if err := service.SetInternalPostgresConnectionURL(cfg.DatabaseURL); err != nil {
		log.Fatalf("interactive database handle: %v", err)
	}
	executionSettings, err := config.ReadExecutionSettings(cfg.ExecutionSettingsFile, service.ExecutionConcurrency())
	if err != nil {
		log.Fatalf("execution settings: %v", err)
	}
	service.SetExecutionConcurrency(executionSettings.ProjectConcurrency)
	service.SetOrchestratorStore(orchestratorStore)
	service.SetGitSurface(cfg.GitSettingsFile, pendingcommit.NewStore(cfg.GitPendingCommitsFile))
	service.SetRuntimeInstanceID(cfg.InstanceID)
	service.SetEnvironmentProber(sandboxenv.NewProber(cfg.RunnerImage, cfg.Sandbox))
	startup.phase("service wiring")
	reclaimObsoleteStorage(cfg, service)
	startup.phase("reclaim obsolete storage")
	stopArtifacts := configureArtifactStore(cfg, service)
	defer stopArtifacts()
	stopChatArchive := configureChatArchive(cfg, service)
	defer stopChatArchive()
	stopChatAgentTasks := configureChatAgentTaskRetention(cfg, store)
	defer stopChatAgentTasks()
	stopIntegrationRecovery := configureIntegrationRecovery(service)
	defer stopIntegrationRecovery()
	service.SetRemoteStorageConnector(remoteinput.NewRcloneConnector())
	remoteStore, cleanupRemote, stopRemote := configureRemoteInputs(cfg, service)
	service.SetRemoteInputStore(remoteStore)
	defer stopRemote()
	cleanupRemote()
	startup.phase("background services")
	handler := httpapi.New(service, store, bus, cfg)
	server := newHTTPServer(cfg.Addr, handler)

	go func() {
		startup.done()
		log.Printf("kernl backend listening on %s planner=%s sandbox=%s", cfg.Addr, cfg.Planner, cfg.Sandbox)
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("http server: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	service.DetachInteractiveTerminals()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := server.Shutdown(ctx); err != nil {
		log.Printf("shutdown: %v", err)
	}
}

func reclaimObsoleteStorage(cfg config.Config, service *app.Service) {
	tempRoot := app.CheckoutTemporaryRoot(cfg.StateFile, os.TempDir())
	result, err := service.ReclaimObsoleteStorage(tempRoot, cfg.DependencyCacheDir, time.Now().UTC().Add(-app.ObsoleteStorageGrace))
	if err != nil {
		log.Printf("obsolete storage reclaim failed: %v", err)
		return
	}
	if result.ReclaimedBytes > 0 {
		log.Printf("obsolete storage reclaimed: bytes=%d temp_directories=%d dependency_cache_directories=%d", result.ReclaimedBytes, result.TempDirectories, result.DependencyCacheDirectories)
	}
}

func configureRemoteInputs(cfg config.Config, service *app.Service) (app.RemoteInputStore, func(), func()) {
	var store app.RemoteInputStore
	var session app.RemoteInputSessionStore
	var cleanup func(context.Context, time.Time) error
	if cfg.Tunnel.DaemonURL != "" {
		client, err := tunneldaemon.NewClient(cfg.Tunnel.DaemonURL, cfg.Tunnel.DaemonToken)
		if err != nil {
			log.Fatalf("tunnel daemon client: %v", err)
		}
		probeCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		providers, err := client.Providers(probeCtx)
		cancel()
		if err != nil {
			log.Fatalf("tunnel daemon providers: %v", err)
		}
		service.SetTunnelProviders(providers)
		service.SetTunnelProviderConnector(client)
		store, session, cleanup = client, client, client.Cleanup
	} else {
		manager, err := remoteinput.NewTunnelManager(cfg.Tunnel)
		if err != nil {
			log.Fatalf("remote storage configuration: %v", err)
		}
		service.SetTunnelProviders(remoteinput.TunnelProviders())
		service.SetTunnelProviderConnector(remoteinput.NewTunnelConnector(cfg.Tunnel.SecretsDir))
		store, session, cleanup = manager, manager, manager.Cleanup
	}
	startCtx, startCancel := context.WithTimeout(context.Background(), 2*time.Minute)
	if err := session.StartRemoteInputSession(startCtx); err != nil {
		startCancel()
		log.Fatalf("tunnel session start: %v", err)
	}
	startCancel()
	cleanupRemote := func() {
		if !store.Status().Enabled {
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
		defer cancel()
		if err := cleanup(ctx, time.Now().UTC().Add(-app.RemoteInputRetention)); err != nil {
			log.Printf("remote storage retention cleanup failed: %v", err)
		}
	}
	stopRemote := func() {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := session.StopRemoteInputSession(ctx); err != nil {
			log.Printf("remote input session close failed: %v", err)
		}
	}
	return store, cleanupRemote, stopRemote
}

// tunnelInputManager remains a narrow compatibility helper for package-level
// tests and non-daemon development paths. Production stack mode uses the
// tunnel daemon client above.
func tunnelInputManager(cfg config.TunnelConfig) (*remoteinput.Manager, error) {
	return remoteinput.NewTunnelManager(cfg)
}

func configureArtifactStore(cfg config.Config, service *app.Service) func() {
	settings, err := config.ReadArtifactSettings(cfg.Artifacts)
	if err != nil {
		log.Fatalf("artifact settings: %v", err)
	}
	store, err := artifactstore.NewMinIO(artifactstore.Config{Endpoint: cfg.Artifacts.Endpoint, AccessKey: cfg.Artifacts.AccessKey, SecretKey: cfg.Artifacts.SecretKey, Bucket: cfg.Artifacts.Bucket, Region: cfg.Artifacts.Region})
	if err != nil {
		log.Fatalf("artifact store: %v", err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	if err := store.EnsureBucket(ctx); err != nil {
		cancel()
		log.Fatalf("artifact bucket: %v", err)
	}
	cancel()
	service.SetArtifactStore(store, settings.RetentionDays)
	service.SetBundleWindowLimit(settings.BundleWindowLimit)
	service.SetChatInputLimits(settings.AttachmentCountLimit, settings.RequestBundleTotalBytes, settings.RequestBundlePartBytes, settings.RequestBundlePartLimit)
	cleanup := func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancel()
		before := time.Now().UTC().Add(-time.Duration(service.ArtifactSettings().RetentionDays) * 24 * time.Hour)
		if err := service.CleanupArtifacts(ctx, before); err != nil {
			log.Printf("artifact retention cleanup failed: %v", err)
		}
	}
	cleanup()
	stop := make(chan struct{})
	go func() {
		ticker := time.NewTicker(12 * time.Hour)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				cleanup()
			case <-stop:
				return
			}
		}
	}()
	return func() { close(stop) }
}

// configureChatAgentTaskRetention wires the browser-agent task retention
// sweep. Settled task rows are bookkeeping, not evidence — durable request
// history lives in the audit bus — but they were never removed, so the table
// grew with every request and carried completed work forever into every queue
// read built on top of it.
func configureChatAgentTaskRetention(cfg config.Config, store *session.Store) func() {
	sweep := func() {
		before := time.Now().UTC().Add(-time.Duration(cfg.ChatAgentTasks.RetentionHours) * time.Hour)
		removed, err := store.PruneChatAgentTasks(before)
		if err != nil {
			log.Printf("chat agent task retention sweep failed: %v", err)
			return
		}
		if removed > 0 {
			log.Printf("chat agent task retention sweep removed %d settled tasks", removed)
		}
	}
	sweep()
	stop := make(chan struct{})
	go func() {
		ticker := time.NewTicker(time.Duration(cfg.ChatAgentTasks.SweepIntervalMinutes) * time.Minute)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				sweep()
			case <-stop:
				return
			}
		}
	}()
	return func() { close(stop) }
}

// configureChatArchive wires the passive chat-archive compaction sweep
// (ADR-0031). It must run after configureArtifactStore: compaction depends
// on the artifact store already being set.
func configureChatArchive(cfg config.Config, service *app.Service) func() {
	sweep := func() {
		// Generous timeout: strictly-sequential, throttled processing of
		// many due sessions in one sweep can legitimately take a while.
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
		defer cancel()
		cutoff := time.Now().UTC().Add(-time.Duration(cfg.ChatArchive.GraceHours) * time.Hour)
		if err := service.CompactArchivedChats(ctx, cutoff); err != nil {
			log.Printf("chat archive compaction failed: %v", err)
		}
	}
	sweep()
	stop := make(chan struct{})
	go func() {
		ticker := time.NewTicker(time.Duration(cfg.ChatArchive.SweepIntervalMinutes) * time.Minute)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				sweep()
			case <-stop:
				return
			}
		}
	}()
	return func() { close(stop) }
}
