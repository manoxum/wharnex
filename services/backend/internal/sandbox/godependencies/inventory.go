package godependencies

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/filecopy"
)

type goModuleDownload struct {
	Path  string
	Dir   string
	Info  string
	GoMod string
	Zip   string
	Error string
}

// goModuleInventoryCommand inventories the main module's *build list* — the
// exact modules needed to build and verify this project. The `all` pattern is
// deliberately absent: it walks test dependencies of dependencies, which are
// neither required to build or verify the project nor present in the host
// cache, and (since Go 1.18) writing that scope with `-mod=mod` semantics
// rewrites the host go.sum. This inventory is strictly read-only with respect
// to the host: GOFLAGS=-mod=readonly turns any attempt to update go.mod into
// a hard error instead of a silent host mutation.
func goModuleInventoryCommand(moduleRoot string) *exec.Cmd {
	return goModuleInventoryCommandFromCacheContext(context.Background(), moduleRoot, "")
}

func goModuleInventoryCommandFromCache(moduleRoot, cacheRoot string) *exec.Cmd {
	return goModuleInventoryCommandFromCacheContext(context.Background(), moduleRoot, cacheRoot)
}

func goModuleInventoryCommandFromCacheContext(ctx context.Context, moduleRoot, cacheRoot string) *exec.Cmd {
	cmd := exec.CommandContext(ctx, "go", "mod", "download", "-json")
	cmd.Dir = moduleRoot
	cmd.Env = append(os.Environ(), "GOPROXY=off", "GOFLAGS=-mod=readonly")
	if cacheRoot != "" {
		cmd.Env = append(cmd.Env, "GOMODCACHE="+cacheRoot)
	}
	return cmd
}

// truncateForError bounds a diagnostic snippet (e.g. captured stderr) so a
// single failing command cannot blow out an error message.
func truncateForError(s string, limit int) string {
	s = strings.TrimSpace(s)
	if len(s) <= limit {
		return s
	}
	return s[:limit] + "…"
}

func Prepare(workspace contracts.Workspace, command domain.CommandSpec) error {
	return PrepareContext(context.Background(), workspace, command)
}

func PrepareContext(ctx context.Context, workspace contracts.Workspace, command domain.CommandSpec) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	targetCache := filepath.Join(workspace.Path, ".kernl", "go-mod")
	if command.Network {
		// A network-approved command resolves modules inside the isolated runner.
		// Seed it from the Wharnex-owned cache when available, but never require
		// either that cache or the host cache before the container can start.
		if err := os.MkdirAll(targetCache, 0o755); err != nil {
			return err
		}
		return mergeGoModuleCacheContext(ctx, workspace.GoModuleCachePath, targetCache)
	}
	sourceCwd, err := filecopy.RelativePath(workspace.SourcePath, command.Cwd)
	if err != nil {
		return err
	}
	moduleRoot, ok := nearestGoModuleRoot(workspace.SourcePath, sourceCwd)
	if !ok {
		return nil
	}
	marker := filepath.Join(targetCache, ".wharness-ready")
	if _, err := os.Stat(marker); err == nil {
		return nil
	}
	if workspace.GoModuleCachePath != "" {
		if err := hydrateGoDependenciesFromCacheContext(ctx, moduleRoot, targetCache, workspace.GoModuleCachePath, "private Wharnex Go module cache"); err == nil {
			return os.WriteFile(marker, []byte("offline module cache ready\n"), 0o600)
		} else if ctx.Err() != nil {
			return ctx.Err()
		}
		// A failed private-cache attempt may have copied a prefix before finding
		// an incomplete entry. Discard only this fresh sandbox cache before
		// falling back to the host compatibility source.
		if err := os.RemoveAll(targetCache); err != nil {
			return fmt.Errorf("reset incomplete private Go module cache: %w", err)
		}
	}
	// This fallback reads the GOMODCACHE of the process Wharnex itself runs in.
	// That is the operator's machine only in development mode; in the normal
	// stack it is the control container, whose /go/pkg/mod does not exist at
	// all. Calling it "host" made a container measurement read as a statement
	// about the operator's machine, so the diagnostic names what was actually
	// inspected (see adr/ADR-0045).
	cacheOutput, err := exec.CommandContext(ctx, "go", "env", "GOMODCACHE").Output()
	if err != nil {
		return fmt.Errorf("%w: resolve the Wharnex runtime Go module cache: %v", contracts.ErrOfflineDependenciesUnavailable, err)
	}
	runtimeCache := strings.TrimSpace(string(cacheOutput))
	if runtimeCache == "" || !filepath.IsAbs(runtimeCache) {
		return fmt.Errorf("%w: the Wharnex runtime reports no usable GOMODCACHE", contracts.ErrOfflineDependenciesUnavailable)
	}
	if err := hydrateGoDependenciesFromCacheContext(ctx, moduleRoot, targetCache, runtimeCache, runtimeCacheLabel(runtimeCache)); err != nil {
		return err
	}
	if err := os.MkdirAll(targetCache, 0o755); err != nil {
		return err
	}
	return os.WriteFile(marker, []byte("offline module cache ready\n"), 0o600)
}

// runtimeCacheLabel names the compatibility cache in the operator's own terms.
// The distinction is load-bearing for the remedy: an absent cache inside the
// control container is Wharnex's own infrastructure to fix, while an absent
// cache in development mode points at the operator's Go installation.
func runtimeCacheLabel(path string) string {
	if info, err := os.Stat(path); err != nil || !info.IsDir() {
		return "Wharnex runtime Go module cache (" + path + ", which does not exist in this runtime)"
	}
	return "Wharnex runtime Go module cache (" + path + ")"
}

func hydrateGoDependenciesFromCache(moduleRoot, targetCache, sourceCache, cacheLabel string) error {
	return hydrateGoDependenciesFromCacheContext(context.Background(), moduleRoot, targetCache, sourceCache, cacheLabel)
}
