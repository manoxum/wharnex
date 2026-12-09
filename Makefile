ROOT_DIR := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))
NPM_CACHE ?= $(HOME)/.cache/wharness-npm
DEPS_CACHE_DIR ?= $(ROOT_DIR)/.harness/cache/dependencies
BUILD_CACHE_DIR ?= $(ROOT_DIR)/.harness/cache/builds
BUILD_JOBS ?= 2
RUNNER_IMAGE ?= kernl-runner:local
DIST_DIR ?= $(ROOT_DIR)/dist
BACKEND_BIN := $(DIST_DIR)/bin/wharness-backend
HOST_PTY_BIN := $(DIST_DIR)/bin/wharnex-host-pty
BUILD_STAMP := $(ROOT_DIR)/.harness/build-success
BUILD_BASELINE_STAMP := $(ROOT_DIR)/.harness/build-previous-success

.PHONY: reset-data clean-all help deps deps-unlocked deps-status deps-refresh deps-refresh-unlocked build-status build-refresh storage-prune storage-reclaim runner-deps build build-stage build-stage-unlocked publish release publish-increment release-increment desk-clean desk-build-all build-all build-backend build-frontend build-webapp build-desktop build-runner build-plan stack-build \
	stack-up stack-stop stack-down stack-status stack-logs backend-check frontend-check webapp-check desktop-check lifecycle-check domain-layout-check check test start stop restart status logs \
	electron-runtime-check electron-runtime-install electron-runtime-status \
	up-link-host-check up-link-host-install up-link-host-status \
	electron-sandbox-check electron-sandbox-install electron-sandbox-restore \
	run-backend run-frontend run-webapp run-desktop install-dev clean export export-check \
	desk-build-linux desk-build-windows desk-test

help:
	@printf '%s\n' \
		'Wharnex lifecycle:' \
		'  make build    Build application/stack/runner images, reconcile services, then the desk for all platforms (cached; WHARNEX_DESK_BUILD=0 skips)' \
		'  make build-stage  Build artifacts/images without replacing running services (self-evolution)' \
		'  make deps-status   Show dependency fingerprint cache state' \
		'  make deps-refresh  Force deterministic dependency re-hydration' \
		'  make build-status  Show compiled-artifact fingerprint cache state' \
		'  make build-refresh Force recompilation while preserving dependency caches' \
		'  make storage-prune Remove obsolete temporary workspaces and dependency caches' \
		'  make storage-reclaim Reclaim settled self-evolution snapshots, oversized logs' \
		'                    and Docker layer/build-cache garbage (runs inside make build)' \
		'                    WHARNESS_RECLAIM_KEEP_HOURS=72 WHARNESS_RECLAIM_DOCKER=1' \
		'                    WHARNESS_RECLAIM_VOLUMES=1 also reclaims orphaned anonymous volumes' \
		'  make build-runner  Directly build the Protected Docker runner (requires running Docker)' \
		'  make build-all     Compatibility alias for the complete make build lifecycle' \
		'  make start    Reconcile Compose services and start Desktop on the host' \
		'  make install-dev Install the per-instance launcher/OS shortcut, then build and start Wharnex' \
		'  make stop     Stop Desktop only; Compose services and tunnel URLs stay alive' \
		'  make restart  Restart Desktop/application containers while preserving tunnel/database' \
		'  make stack-up     Ensure the persistent Compose stack is running' \
		'  make stack-stop   Stop all Compose services, preserving containers/volumes' \
		'  make stack-down   Remove Compose containers/network, preserving named volumes' \
		'  make stack-status Show Compose service state' \
		'  make stack-logs   Follow Compose service logs' \
		'  make status   Show Desktop + Compose service status' \
		'  make logs     Show categorized frontend, Electron, ChatGPT and self-evolution logs' \
		'                SOURCE=chatgpt FILTER=error FOLLOW=1 TAIL=200' \
		'  make check    Run backend/frontend/webapp/desktop quality checks' \
		'' \
		'Native (non-Docker) distribution, see desk/README.md:' \
		'  make desk-build-linux    Build desk/dist/linux and the .tar.gz package (never publishes)' \
		'  make desk-build-windows  Build desk/dist/win32 and the .zip package (SIGN=off skips signing)' \
		'  make desk-test           Run the desk supervisor/launcher/setup tests and Windows cross-builds' \
		'  make publish             Build everything and PUBLISH: Docker Hub images + GitHub release (desk packages + compose.yml)' \
		'  make release             Publish the available build (same VERSION); builds what is missing first' \
		'' \
		'Data reset (destructive):' \
		'  make reset-data   Drop every Wharnex table, empty the artifact bucket and reset' \
		'                    the Electron userData. Keeps the authenticated ChatGPT session' \
		'                    and backs PostgreSQL up first. Requires typing RESET WHARNEX.' \
		'                    RESET_BROWSER_SESSION=1 also destroys the ChatGPT login' \
		'                    RESET_BACKUP=0 skips the PostgreSQL backup' \
		'  make clean        Remove build output only; runtime data is untouched' \
		'  make clean-all    clean + reset-data' \
		'' \
		'Linux Electron runtime:' \
		'  make electron-runtime-check     Verify immutable runtime / user-namespace fallback' \
		'  make electron-runtime-install   Install versioned root-owned runtime under /opt/wharness' \
		'  make electron-runtime-status    Show current runtime metadata' \
		'  make up-link-host-status        Show Linux namespace/AppArmor readiness' \
		'  make up-link-host-install       Install the scoped up-whx-link host profile' \
		'  electron-sandbox-* targets remain compatibility aliases' \
		'' \
		'Linux graphics override:' \
		'  WHARNESS_OZONE_PLATFORM=wayland make start'

deps:
	@WHARNESS_ROOT="$(ROOT_DIR)" \
		"$(ROOT_DIR)/scripts/build-lock.sh" \
		make --no-print-directory deps-unlocked


deps-unlocked:
	@command -v git >/dev/null || { echo 'git is required' >&2; exit 1; }
	@command -v curl >/dev/null || { echo 'curl is required' >&2; exit 1; }
	@WHARNESS_ROOT="$(ROOT_DIR)" \
		WHARNESS_NPM_CACHE="$(NPM_CACHE)" \
		WHARNESS_DEPS_CACHE_DIR="$(DEPS_CACHE_DIR)" \
		"$(ROOT_DIR)/scripts/deps-cache.sh" sync


deps-status:
	@WHARNESS_ROOT="$(ROOT_DIR)" \
		WHARNESS_NPM_CACHE="$(NPM_CACHE)" \
		WHARNESS_DEPS_CACHE_DIR="$(DEPS_CACHE_DIR)" \
		"$(ROOT_DIR)/scripts/deps-cache.sh" status


deps-refresh:
	@WHARNESS_ROOT="$(ROOT_DIR)" \
		"$(ROOT_DIR)/scripts/build-lock.sh" \
		make --no-print-directory deps-refresh-unlocked


deps-refresh-unlocked:
	@WHARNESS_ROOT="$(ROOT_DIR)" \
		WHARNESS_NPM_CACHE="$(NPM_CACHE)" \
		WHARNESS_DEPS_CACHE_DIR="$(DEPS_CACHE_DIR)" \
		"$(ROOT_DIR)/scripts/deps-cache.sh" refresh

build-status:
	@WHARNESS_ROOT="$(ROOT_DIR)" \
		WHARNESS_BUILD_CACHE_DIR="$(BUILD_CACHE_DIR)" \
		WHARNESS_BUILD_BASELINE_STAMP="$(BUILD_BASELINE_STAMP)" \
		"$(ROOT_DIR)/scripts/build-cache.sh" status

build-refresh:
	@WHARNESS_BUILD_FORCE=1 $(MAKE) --no-print-directory build

runner-deps:
	@command -v docker >/dev/null || { echo 'docker is required to build the Protected runner' >&2; exit 1; }
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/docker-daemon-guard.sh"

build-backend:
	@mkdir -p "$(dir $(BACKEND_BIN))"
	@WHARNESS_ROOT="$(ROOT_DIR)" WHARNESS_BUILD_CACHE_DIR="$(BUILD_CACHE_DIR)" \
		WHARNESS_BUILD_BASELINE_STAMP="$(BUILD_BASELINE_STAMP)" WHARNESS_BUILD_FORCE="$(WHARNESS_BUILD_FORCE)" \
		"$(ROOT_DIR)/scripts/build-cache.sh" run backend sh -c \
		'cd "$(ROOT_DIR)/services/backend" && CGO_ENABLED=0 go build -o "$(BACKEND_BIN)" ./cmd/harness && CGO_ENABLED=0 go build -o "$(HOST_PTY_BIN)" ./cmd/hostpty'

build-frontend:
	@WHARNESS_ROOT="$(ROOT_DIR)" WHARNESS_BUILD_CACHE_DIR="$(BUILD_CACHE_DIR)" \
		WHARNESS_BUILD_BASELINE_STAMP="$(BUILD_BASELINE_STAMP)" WHARNESS_BUILD_FORCE="$(WHARNESS_BUILD_FORCE)" \
		"$(ROOT_DIR)/scripts/build-cache.sh" run frontend sh -c \
		'cd "$(ROOT_DIR)/services/frontend" && npm test -- --run src/components/chat/panel/testing/composerQueue.test.tsx && npm run build'

build-webapp:
	@WHARNESS_ROOT="$(ROOT_DIR)" WHARNESS_BUILD_CACHE_DIR="$(BUILD_CACHE_DIR)" \
		WHARNESS_BUILD_BASELINE_STAMP="$(BUILD_BASELINE_STAMP)" WHARNESS_BUILD_FORCE="$(WHARNESS_BUILD_FORCE)" \
		"$(ROOT_DIR)/scripts/build-cache.sh" run webapp sh -c \
		'cd "$(ROOT_DIR)/services/webapp" && npm run build'

build-desktop:
	@WHARNESS_ROOT="$(ROOT_DIR)" WHARNESS_BUILD_CACHE_DIR="$(BUILD_CACHE_DIR)" \
		WHARNESS_BUILD_BASELINE_STAMP="$(BUILD_BASELINE_STAMP)" WHARNESS_BUILD_FORCE="$(WHARNESS_BUILD_FORCE)" \
		"$(ROOT_DIR)/scripts/build-cache.sh" run desktop sh -c \
		'cd "$(ROOT_DIR)/services/desktop" && npm run build'

build-runner: runner-deps
	docker build -t "$(RUNNER_IMAGE)" -f "$(ROOT_DIR)/docker/runner/Dockerfile" "$(ROOT_DIR)"

build-stage:
	@WHARNESS_ROOT="$(ROOT_DIR)" \
		"$(ROOT_DIR)/scripts/build-lock.sh" \
		make --no-print-directory build-stage-unlocked


build-stage-unlocked:
	@mkdir -p "$(dir $(BUILD_STAMP))"
	@if [ -f "$(BUILD_STAMP)" ]; then cp -p "$(BUILD_STAMP)" "$(BUILD_BASELINE_STAMP)"; fi
	@rm -f "$(BUILD_STAMP)"
	@$(MAKE) --no-print-directory deps-unlocked
	@$(MAKE) --no-print-directory -j"$(BUILD_JOBS)" build-backend build-frontend build-webapp build-desktop
	@$(MAKE) --no-print-directory stack-build
	@touch "$(BUILD_STAMP)"
	@rm -f "$(BUILD_BASELINE_STAMP)"
	@printf '\nWharness build stage complete; running stack services were not replaced.\n'

build: build-stage
	@$(MAKE) --no-print-directory up-link-host-install
	@$(MAKE) --no-print-directory build-runner
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/stack.sh" ensure
	@$(MAKE) --no-print-directory storage-prune
	@$(MAKE) --no-print-directory storage-reclaim
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/source-fingerprint.sh" write
	@printf '\nWharness build complete; backend/frontend/webapp reconciled and durable tunnel/database preserved.\n'
	@$(MAKE) --no-print-directory desk-build-all

# Final step of `make build`: the native desk for all platforms, reused when the sources are unchanged
# (DESK_FORCE=1 rebuilds). It runs after the Docker lifecycle is complete and never rolls it back. The dev launcher
# sets WHARNEX_DESK_BUILD=0 so a source change does not pay for the desk; set it to 0 to skip here as well.
# Removes the desk build artifacts (desk/dist and the Electron packaging output); also runs automatically after a successful publish/release.
desk-clean:
	@"$(ROOT_DIR)/desk/scripts/desk-build.sh" clean

desk-build-all:
	@if [ "$(WHARNEX_DESK_BUILD)" = "0" ]; then printf 'Desk build skipped (WHARNEX_DESK_BUILD=0).\n'; \
	else "$(ROOT_DIR)/desk/scripts/desk-build.sh" ensure; fi

storage-prune:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/storage-prune.sh"

# Host-side counterpart of storage-prune: reclaims what the backend cannot see.
# Reclamation is housekeeping and must never fail the lifecycle command that
# ran it, so a partial sweep is reported and the build still succeeds.
storage-reclaim:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/storage-reclaim.sh" || \
		printf '[reclaim] host reclamation reported problems; build unaffected\n' >&2


build-all:
	@$(MAKE) --no-print-directory build
	@printf '\nWharness complete build lifecycle finished.\n'

build-plan:
	@printf '%s\n' deps build-backend build-frontend build-webapp build-desktop stack-build build-runner

stack-build:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/stack.sh" build

stack-up:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/stack.sh" ensure

stack-stop:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/stack.sh" stop

stack-down:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/stack.sh" down

stack-status:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/stack.sh" status

stack-logs:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/stack.sh" logs

backend-check:
	cd "$(ROOT_DIR)/services/backend" && gofmt -w . && go vet ./... && go test ./... && go test -race ./...

frontend-check:
	cd "$(ROOT_DIR)/services/frontend" && npm run typecheck && npm run lint && npm test -- --run && npm run build

webapp-check:
	cd "$(ROOT_DIR)/services/webapp" && npm run typecheck && npm test && npm run build

desktop-check:
	cd "$(ROOT_DIR)/services/desktop" && npm run check

lifecycle-check:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/lifecycle-check.sh"

# Manual gate (SoT/QUALITY_GATES.md G11); not part of `check` yet — see adr/ADR-0066.
file-size-check:
	@"$(ROOT_DIR)/scripts/check-file-size.sh"

domain-layout-check:
	@node --test "$(ROOT_DIR)/scripts/quality/domain-layout.test.mjs"
	@node "$(ROOT_DIR)/scripts/quality/domain-layout.mjs"

check:
	@$(MAKE) --no-print-directory domain-layout-check
	@$(MAKE) --no-print-directory backend-check
	@$(MAKE) --no-print-directory frontend-check
	@$(MAKE) --no-print-directory webapp-check
	@$(MAKE) --no-print-directory desktop-check
	@$(MAKE) --no-print-directory lifecycle-check
	@$(MAKE) --no-print-directory export-check

test: check

electron-runtime-check:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/electron-runtime.sh" check

electron-runtime-install:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/electron-runtime.sh" install

electron-runtime-status:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/electron-runtime.sh" status

up-link-host-check:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/up-whx-link-host.sh" check

up-link-host-install:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/up-whx-link-host.sh" install

up-link-host-status:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/up-whx-link-host.sh" status

# Compatibility aliases retained for operators/scripts from v1.2.23.x.
electron-sandbox-check: electron-runtime-check

electron-sandbox-install: electron-runtime-install

electron-sandbox-restore: electron-runtime-install

start:
	@WHARNESS_ROOT="$(ROOT_DIR)" WHARNESS_RUNNER_IMAGE="$(RUNNER_IMAGE)" "$(ROOT_DIR)/scripts/start.sh"

install-dev:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/install-dev.sh"
	@$(MAKE) --no-print-directory build start

stop:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/stop.sh"

restart: stop start

status:
	@WHARNESS_ROOT="$(ROOT_DIR)" "$(ROOT_DIR)/scripts/status.sh"

logs: export WHARNESS_ROOT := $(ROOT_DIR)
logs: export WHARNESS_LOG_SOURCE = $(or $(SOURCE),all)
logs: export WHARNESS_LOG_FILTER = $(FILTER)
logs: export WHARNESS_LOG_FOLLOW = $(or $(FOLLOW),0)
logs: export WHARNESS_LOG_TAIL = $(or $(TAIL),120)
logs:
	@"$(ROOT_DIR)/scripts/logs.sh"

run-backend:
	cd "$(ROOT_DIR)/services/backend" && go run ./cmd/harness

run-frontend:
	cd "$(ROOT_DIR)/services/frontend" && npm run dev

run-webapp:
	cd "$(ROOT_DIR)/services/webapp" && npm run dev

run-desktop:
	cd "$(ROOT_DIR)/services/desktop" && npm run dev

# clean removes build output only. Runtime data lives in PostgreSQL, MinIO and
# the Electron userData, and is destroyed by `make reset-data` — a separate,
# explicitly confirmed target, so rebuilding never costs anyone their sessions.
clean:
	@$(MAKE) --no-print-directory stop || true
	@$(MAKE) --no-print-directory desk-clean
	rm -rf "$(DIST_DIR)" "$(ROOT_DIR)/services/frontend/dist" "$(ROOT_DIR)/services/webapp/dist" "$(ROOT_DIR)/.harness/run" "$(ROOT_DIR)/.harness/logs" \
		"$(BUILD_CACHE_DIR)" "$(BUILD_STAMP)" "$(BUILD_BASELINE_STAMP)"

# Destroys this checkout's runtime data: every Wharnex table, every artifact
# object, and the Electron userData. Preserves the authenticated ChatGPT
# browser partition unless RESET_BROWSER_SESSION=1. Backs PostgreSQL up first
# unless RESET_BACKUP=0.
reset-data: export WHARNESS_ROOT := $(ROOT_DIR)
reset-data:
	@"$(ROOT_DIR)/scripts/reset-data.sh" \
		$(if $(filter 1,$(RESET_BROWSER_SESSION)),--include-browser-session,) \
		$(if $(filter 0,$(RESET_BACKUP)),--no-backup,)

# clean-all is the full wipe: build output and runtime data together.
clean-all: clean reset-data

EXPORT_DIR ?= $(abspath $(ROOT_DIR)/../project-context/wharness)
EXPORT_ARCHIVE ?= $(EXPORT_DIR)/wharness.zip
export:
	@"$(ROOT_DIR)/scripts/export.sh" "$(ROOT_DIR)" "$(EXPORT_ARCHIVE)"

export-check:
	@set -eu; \
		tmp_dir=$$(mktemp -d); \
		trap 'rm -rf "$$tmp_dir"' EXIT; \
		$(MAKE) --no-print-directory export EXPORT_ARCHIVE="$$tmp_dir/wharness.zip"; \
		test -s "$$tmp_dir/wharness.zip"; \
		unzip -tqq "$$tmp_dir/wharness.zip"; \
		unzip -p "$$tmp_dir/wharness.zip" EXPORTS.md | grep -F 'Schema: `wharness.exports/v1`' >/dev/null; \
		unzip -p "$$tmp_dir/wharness.zip" EXPORTS.md | grep -F '## Wharnex recent logs' >/dev/null; \
		unzip -p "$$tmp_dir/wharness.zip" EXPORT_INDEX.md | grep -F 'Schema: `wharness.export-index/v1`' >/dev/null; \
		unzip -Z1 "$$tmp_dir/wharness.zip" > "$$tmp_dir/entries.txt"; \
		if grep -E '(^|/)\.harness/|(^|/)\.idea/|\.(orig|rej)$$|(^|/)(kernl-context-|wharness-input-|wharness-bundle-)' "$$tmp_dir/entries.txt" >/dev/null; then \
			echo 'export contains a forbidden runtime/generated entry' >&2; \
			exit 1; \
		fi; \
		if test -d "$(ROOT_DIR)/patches"; then \
			find "$(ROOT_DIR)/patches" -maxdepth 1 -type f -name '*.patch' -printf 'patches/%f\n' | sort > "$$tmp_dir/expected-patches.txt"; \
			while IFS= read -r patch_entry; do \
				test -z "$$patch_entry" || grep -F -x "$$patch_entry" "$$tmp_dir/entries.txt" >/dev/null || { \
					echo "export omitted repository patch: $$patch_entry" >&2; \
					exit 1; \
				}; \
			done < "$$tmp_dir/expected-patches.txt"; \
		fi; \
		mkdir "$$tmp_dir/not-an-archive"; \
		if $(MAKE) --no-print-directory export EXPORT_ARCHIVE="$$tmp_dir/not-an-archive" >/dev/null 2>&1; then \
			echo 'export unexpectedly accepted a directory as its archive path' >&2; \
			exit 1; \
		fi; \
		printf 'Export archive checks passed.\n'

# Native (non-Docker) Windows/Linux distribution (adr/ADR-0105). Host toolchain by design; never publishes.
desk-build-linux:
	@"$(ROOT_DIR)/desk/scripts/build-linux.sh"

desk-build-windows:
	@"$(ROOT_DIR)/desk/scripts/build-windows.sh"


# Native desk + Docker images, all platforms (human-invoked; see desk/README.md). DRY_RUN=1 previews.
# publish: build everything and publish (Docker Hub images + GitHub release with desk packages and compose.yml).
# release: publish the available build (same VERSION); builds what is missing first.
increment incremente:
	@:

# Atalhos: sobem a VERSION (+1 no último número) e publicam. O make recusa opções como --incremente.
publish-increment:
	@$(MAKE) --no-print-directory publish INCREMENT=1

release-increment:
	@$(MAKE) --no-print-directory release INCREMENT=1

publish:
	@"$(ROOT_DIR)/desk/scripts/desk-build.sh" publish $(if $(or $(INCREMENT),$(filter increment incremente,$(MAKECMDGOALS))),--increment)

release:
	@"$(ROOT_DIR)/desk/scripts/desk-build.sh" release $(if $(or $(INCREMENT),$(filter increment incremente,$(MAKECMDGOALS))),--increment)

desk-test:
	cd "$(ROOT_DIR)/desk/supervisor" && go vet ./... && go test ./... && GOOS=windows go build -o /dev/null .
	cd "$(ROOT_DIR)/desk/launcher" && go vet ./... && go test ./... && GOOS=windows go vet ./...
	cd "$(ROOT_DIR)/desk/uninstaller" && go vet ./... && go test ./... && GOOS=windows go vet ./...
	cd "$(ROOT_DIR)/desk/desktop-shell" && node --test test/setup.test.js test/native-runtime/*.test.js
	cd "$(ROOT_DIR)/services/backend" && go build ./... && GOOS=windows GOARCH=amd64 go build ./cmd/...
