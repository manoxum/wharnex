package godependencies

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/sandbox/contracts"
	"kernl.local/harness/backend/internal/sandbox/filecopy"
)

func hydrateGoDependenciesFromCacheContext(ctx context.Context, moduleRoot, targetCache, sourceCache, cacheLabel string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	if info, err := os.Stat(sourceCache); err != nil || !info.IsDir() {
		return fmt.Errorf("%w: %s is unavailable", contracts.ErrOfflineDependenciesUnavailable, cacheLabel)
	}
	cmd := goModuleInventoryCommandFromCacheContext(ctx, moduleRoot, sourceCache)
	output, downloadErr := cmd.Output()
	if ctx.Err() != nil {
		return ctx.Err()
	}
	decoder := json.NewDecoder(strings.NewReader(string(output)))
	modules := make([]goModuleDownload, 0)
	for {
		var module goModuleDownload
		if err := decoder.Decode(&module); errors.Is(err, io.EOF) {
			break
		} else if err != nil {
			return fmt.Errorf("%w: decode cached Go module inventory: %v", contracts.ErrOfflineDependenciesUnavailable, err)
		}
		if module.Error != "" {
			return fmt.Errorf("%w: %s: %s; this module is in the project's build list but missing from the %s", contracts.ErrOfflineDependenciesUnavailable, module.Path, module.Error, cacheLabel)
		}
		if module.Dir != "" {
			modules = append(modules, module)
		}
	}
	if downloadErr != nil {
		detail := ""
		var exitErr *exec.ExitError
		if errors.As(downloadErr, &exitErr) && len(exitErr.Stderr) > 0 {
			detail = fmt.Sprintf(": %s", truncateForError(string(exitErr.Stderr), 2000))
		} else {
			detail = fmt.Sprintf(": %v", downloadErr)
		}
		return fmt.Errorf("%w: the project's Go build list could not be resolved from the %s (GOPROXY=off)%s", contracts.ErrOfflineDependenciesUnavailable, cacheLabel, detail)
	}
	for _, module := range modules {
		rel, err := filepath.Rel(sourceCache, module.Dir)
		if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
			return fmt.Errorf("%w: cached module %s escaped GOMODCACHE", contracts.ErrOfflineDependenciesUnavailable, module.Path)
		}
		if err := filecopy.TreeContext(ctx, module.Dir, filepath.Join(targetCache, rel), sourceCache, targetCache); err != nil {
			return fmt.Errorf("%w: copy cached Go module %s: %v", contracts.ErrOfflineDependenciesUnavailable, module.Path, err)
		}
		for _, cachedFile := range []string{module.Info, module.GoMod, module.Zip, module.Zip + "hash"} {
			if cachedFile == "" {
				continue
			}
			fileRel, err := filepath.Rel(sourceCache, cachedFile)
			if err != nil || fileRel == ".." || strings.HasPrefix(fileRel, ".."+string(filepath.Separator)) {
				return fmt.Errorf("%w: cached metadata for %s escaped GOMODCACHE", contracts.ErrOfflineDependenciesUnavailable, module.Path)
			}
			info, err := os.Stat(cachedFile)
			if err != nil {
				return fmt.Errorf("%w: cached metadata for %s is incomplete: %s", contracts.ErrOfflineDependenciesUnavailable, module.Path, filepath.Base(cachedFile))
			}
			if err := filecopy.FileContext(ctx, cachedFile, filepath.Join(targetCache, fileRel), info.Mode().Perm()); err != nil {
				return fmt.Errorf("%w: copy cached metadata for %s: %v", contracts.ErrOfflineDependenciesUnavailable, module.Path, err)
			}
		}
	}
	return nil
}

var goModuleCacheMergeMu sync.Mutex

func MarkNetworkReady(workspace contracts.Workspace, command domain.CommandSpec) error {
	if !command.Network || !Hydrates(command.Argv) {
		return nil
	}
	targetCache := filepath.Join(workspace.Path, ".kernl", "go-mod")
	if err := os.MkdirAll(targetCache, 0o755); err != nil {
		return err
	}
	if workspace.GoModuleCachePath != "" {
		goModuleCacheMergeMu.Lock()
		err := mergeGoModuleCache(targetCache, workspace.GoModuleCachePath)
		goModuleCacheMergeMu.Unlock()
		if err != nil {
			return fmt.Errorf("persist private Go module cache: %w", err)
		}
	}
	return os.WriteFile(filepath.Join(targetCache, ".wharness-ready"), []byte("network-approved module cache ready\n"), 0o600)
}

// mergeGoModuleCache copies only immutable, missing cache entries. Go module
// cache paths are content/version addressed, so an existing path is never
// overwritten. The per-execution readiness marker is intentionally excluded:
// every fresh sandbox validates its current build list before running offline.
func mergeGoModuleCache(source, destination string) error {
	return mergeGoModuleCacheContext(context.Background(), source, destination)
}

func mergeGoModuleCacheContext(ctx context.Context, source, destination string) error {
	if source == "" || destination == "" || filepath.Clean(source) == filepath.Clean(destination) {
		return nil
	}
	info, err := os.Stat(source)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if !info.IsDir() {
		return errors.New("Go module cache source is not a directory")
	}
	return filepath.WalkDir(source, func(path string, entry fs.DirEntry, walkErr error) error {
		if err := ctx.Err(); err != nil {
			return err
		}
		if walkErr != nil {
			return walkErr
		}
		rel, err := filepath.Rel(source, path)
		if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
			return errors.New("Go module cache entry escaped its root")
		}
		if rel == ".wharness-ready" {
			return nil
		}
		target := destination
		if rel != "." {
			target = filepath.Join(destination, rel)
		}
		if entry.Type()&os.ModeSymlink != 0 {
			return fmt.Errorf("Go module cache symlink is not allowed: %s", rel)
		}
		if entry.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		fileInfo, err := entry.Info()
		if err != nil {
			return err
		}
		if !fileInfo.Mode().IsRegular() {
			return nil
		}
		if _, err := os.Lstat(target); err == nil {
			return nil
		} else if !errors.Is(err, os.ErrNotExist) {
			return err
		}
		return filecopy.FileContext(ctx, path, target, fileInfo.Mode().Perm())
	})
}
