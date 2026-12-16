# Quality Gates SoT

## G0 Repository integrity

No credentials, generated context bundles, or temporary workspaces committed.

## G1 Formatting

- Go: `gofmt`
- Frontend: formatter/linter policy

## G2 Static analysis

- `go vet ./...`
- TypeScript typecheck
- ESLint

## G3 Unit/integration

- `go test ./...`
- frontend tests
- Desktop frontend Vitest defaults to at most two workers, with one minimum,
  so a full verification does not occupy every CPU alongside the live workbench.
  Test discovery, isolation, assertions and coverage MUST remain unchanged.
- Desktop's full Node suite MUST run with at most two test-file processes.
  Real native-runtime and shell fixtures must retain their complete assertions;
  startup builds MUST NOT launch an unbounded number of these processes.
- Tab changes MUST pass the shared-implementation coverage and behavior tests in
  `components/presentation/tabs`, the icon-only Agent surface selection tests, and
  `e2e/tabs/workbench.spec.ts` as specified by `SoT/TABS.md`.
- PostgreSQL Session Store migration and CRUD integration tests when the
  Docker-managed test database is available.

## G4 Concurrency

- `go test -race ./...`
- Four disjoint candidates from one revision integrate without replanning.
- Disjoint hunks in one file merge; the same hunk creates one focused conflict request.
- A human/external edit does not supersede an in-flight planner request.
- CAS races and conditional rollback preserve the external writer's value.
- Read/barrier changes select integration re-verification without global baseline repair.
- Frontend tests prove that a conflict uses a persisted cache key distinct from its owning chat's primary ChatGPT view.
- Browser-agent project scoping MUST be proven at the store, not only in the UI: enqueue resolves the canonical project path from a supplied absolute path, from the task's own workspace chat and from its session, and discards a non-path value; a scoped claim refuses a closed project's request-bound work, admits an open project's, admits unattributed work, and still admits account-lifecycle work whatever is open; an unscoped claim keeps its previous behavior; and an unusable project filter fails closed on both the list and the aggregate rather than widening to the whole account.
- Frontend tests MUST prove both project-scoped reads carry the project, that the task panel reports other projects only as a count, and that the agents panel marks and names an agent occupied with another project's task while leaving this project's own work unmarked.

## G5 Build

Canonical operator build command: `make build`. It must:

- resolve/install development dependencies needed by quality gates/Desktop;
- build the compatibility Go/frontend artifacts and validate the Electron desktop runtime;
- build backend, frontend and tunnel Compose images;
- build the configured local Protected runner image;
- install or byte-verify the Linux `up-whx-link` dedicated namespace helper
  and exact-path AppArmor profile when the host enables AppArmor's
  unprivileged-user-namespace restriction; check that the required host `pasta`,
  `ip` and `mount` tools are available with actionable package guidance; never
  disable that restriction;
- where the distribution provides the AppArmor pasta abstraction, install or
  byte-verify the uid-restricted dedicated pasta copy and its exact-path profile;
  probe the selected executable and preserve the system pasta profile;
- reconcile backend/frontend containers while preserving existing PostgreSQL/tunnel containers.
- after the replacement backend is healthy, reclaim only ownership-proven obsolete
  temporary workspaces, context directories and unreachable project dependency
  caches; persisted sessions, request history, current context bases, artifacts
  and live sandboxes MUST remain untouched.
- then reclaim, on the host, what the backend cannot see: settled self-evolution
  transaction directories beyond the retention window, oversized lifecycle logs,
  and Docker layers/build cache unused for that same window. Valid fingerprinted
  dependency and compiled-artifact caches MUST survive — reclamation is
  obsolescence-proven, never a cache wipe — and the immediately previous image
  generation MUST survive so the rollout keeps its image-level rollback path.
  This stage is housekeeping: it reports what it could not reclaim and MUST NOT
  fail the build.

`make install-dev` and the `make start` path that rebuilds a stale checkout reach
the same reclamation because they run `make build`. `WHARNESS_RECLAIM_KEEP_HOURS`
sets the retention window, `WHARNESS_RECLAIM_DOCKER=0` disables the Docker stage,
and `WHARNESS_RECLAIM_VOLUMES=1` opts into reclaiming orphaned anonymous volumes;
named volumes are unreachable from that sweep by construction.

The installed OS launcher MUST retain the executable directories of the
Node/npm/Go toolchain selected at installation, ahead of the desktop session's
PATH. It MUST NOT require an interactive shell or copy the shell environment.
`scripts/launcher/toolchain-check.sh` verifies launch with a reduced desktop
PATH, including toolchain directories containing spaces and single quotes.

`make build-stage` performs application artifact/image staging but MUST NOT replace running services or rebuild the Protected runner, and it is the only build target used by transactional self-evolution. The operator-facing `make build` MUST invoke the runner build with the configured `RUNNER_IMAGE`; `make build-runner` remains available as a direct recovery target.

The checkout-scoped lifecycle lock used by build, activation, rollback and teardown MUST remain bounded and MUST work in both the host util-linux environment and the Alpine/BusyBox backend container that executes self-evolution staging. Portable non-blocking acquisition with a bounded retry loop is required; util-linux-only `flock` flags are forbidden on this path.

## G6 Security

Recommended CI additions: `gosec`, `govulncheck`, `npm audit`, Trivy, secret scanning.

## G7 E2E

Playwright session/bootstrap/manual-plan workflow plus Docker executor tests where Docker is available.


## G8 Desktop shell

- `node --check` for Electron main/preload/dev launcher.
- `node --test services/desktop/security/*.test.mjs` (input, origin, platform and bundle-file boundaries).
- Validate remote view sandbox/context-isolation/Node-integration invariants in review.
- Validate clipboard session/URL/bounds guards.
- Where Electron runtime is available, smoke: launch Desktop -> ChatGPT tab -> login/session persistence -> copy context ZIP -> paste attachment.

## G9 Local lifecycle

The canonical Desktop lifecycle is rooted at the repository Makefile:

- `make build-stage`: stage artifacts and service images without replacing running services.
- `make build`: stage then reconcile backend/frontend while preserving PostgreSQL/tunnel identity.
- `make start`: ensure the persistent Compose stack is healthy and start only the host Electron/Desktop coordinator.
- `make stop`: stop Desktop only; it MUST NOT stop/recreate backend, frontend, PostgreSQL or tunnel services.
- `make stack-stop`: explicitly stop every Compose service while retaining containers and named volumes.
- `make stack-down`: remove Compose containers/network while retaining named data volumes.
- `make status`: report Desktop plus Compose health.

The OS launcher MUST stage a source-change build before stopping the current Desktop. A failed build MUST leave the previous Desktop and Compose services available. If a successful build was previously recorded, the launcher MAY start that available runtime without marking the changed source as built; the next launch must retry the update. First installs without a previous successful build fail with the build error. Direct `make start` for a stopped Desktop still requires a current build unless the launcher explicitly selects this recovery path.

The Desktop source fingerprint MUST ignore generated test output. The Compose frontend build MUST install dependencies from the same committed lockfile used to verify the host frontend build.

Launcher migration regressions MUST cover both OS and direct startup, repeated
launches with a live terminal or unfinished self-evolution, an unavailable prior
build, a build that exits successfully without activation, and retry after the
migration blocker clears. Blocked starts preserve the recorded source fingerprint
and existing runtime; they do not build, stop Desktop or announce a ready update.

Normal `make build`/`make start` MUST use `--no-recreate` for PostgreSQL and tunnel containers. Backend/frontend may roll independently with `--no-deps`; this preserves active temporary tunnel base URLs across application restart/self-evolution. First stack initialization migrates compatible PostgreSQL 17 data from the former checkout-owned PGDATA into the named volume before the new database starts. A distinct logical reconciliation marker MUST repair skipped/partial first migrations by idempotently merging the legacy PostgreSQL rows after the Compose database becomes healthy and verifying session counts before backend activation.
Stack self-evolution MUST NOT execute its restart worker inside the backend container that will be replaced. The backend image MUST contain the local build/control toolchain required by `make build-stage`, and activation MUST be delegated to a detached supervisor container. Application rollout MUST retain the previous backend/frontend image IDs long enough to restore them on failed health checks; tunnel/database containers remain excluded from that rollback boundary.

Runtime state belongs under `~/.wharnex/<project-name>/` (see `SoT/PROJECT_STATE.md`) and must never be committed. Legacy `.harness/` trees migrate on project initialization. Creating,
cloning, or opening a project MUST ensure its root `.gitignore` contains
`/.harness/` before any Wharnex baseline commit. If runtime files are already
tracked, Wharnex MUST remove them from the Git index without deleting their
working-tree copies; the staged removal then travels with the project's next
commit. Ignore repair MUST preserve existing rules and be idempotent.

- **Offline start.** When the source fingerprint is stale and no registry is reachable (`WHARNEX_OFFLINE=1|0` overrides the probe), both the OS launcher and `make start` MUST defer the build and reuse the existing installation when available. A standalone `make start` build that fails while offline falls back the same way. Recovery MUST reuse existing Compose containers, which may be started if stopped. It MUST NOT reconcile newly tagged images or build replacements. If the previous containers were removed or cannot start, report that the prior installation could not be recovered. The failed or deferred update remains pending. The launcher fixture and `scripts/stack/*.test.mjs` cover these paths.

## G11 File size and module boundaries

- `scripts/check-file-size.sh` (`make file-size-check`) reports every new,
  extension-matched, non-exempt file over 200 lines against a base ref, per
  `SoT/CODE_QUALITY.md` and `adr/ADR-0066`.
- Not currently invoked by `scripts/quality-gates.sh` or CI — run manually
  until deliberately promoted to a blocking gate. Reviewers enforce the
  extract-on-touch rule for legacy oversized files by inspection, since that
  rule is not mechanically checkable.

## G12 Database identities and migration

- Run `go test ./internal/dbidentity -count=1` from `services/backend` with
  `WHARNESS_TEST_DATABASE_URL` set to a disposable PostgreSQL 17 database.
  `scripts/quality-gates.sh` executes this gate when that URL is configured;
  set `WHARNEX_REQUIRE_DATABASE_GATE=1` to make an absent URL fail, as required
  in CI and release jobs that change this contract.
- With a PostgreSQL test database configured, a catalog integration test MUST
  initialize the legacy schema, apply the shared identity migration twice, and
  assert every project-owned base table has `id bigint` as its sole identity
  primary key, and non-null unique `sid text` and `uid uuid` columns. Every
  declared relational foreign key MUST use `bigint` and target an `id` key.
- Seeded legacy data MUST keep its former string key as `sid`; repeated migration
  MUST preserve `id`, `sid`, `uid`, row counts and numeric relationships. The
  gate MUST reject collisions, missing required references and incomplete prior upgrades
  rather than repairing them through data loss or weakened assertions.
- Persistence tests MUST prove relationship lookup and joins use numeric IDs;
  transport tests MUST prove callers can use `sid` or `uid` and cannot supply a
  numeric database ID as a record identifier. Newly introduced reference columns
  and endpoints MUST add focused regression tests at those boundaries.
- CI and releases that modify schema, persistence or backend identity contracts
  MUST run this gate against PostgreSQL. A local run without a configured test
  database MAY report the integration portion as skipped, but that skipped run
  does not satisfy the release gate.

## G13 Domain-owned source layout

- `make domain-layout-check` validates every newly added implementation and
  test file since the parent of the ADR-0085 adoption commit (or
  `WHARNEX_DOMAIN_LAYOUT_BASE`),
  staged addition, and untracked file against
  `SoT/PROJECT_STRUCTURE.md`. It runs as part of `make check` and
  `scripts/quality-gates.sh`.
- The gate permits only named service domains and documented runtime entry
  points. It also rejects a new or relocated source/test file when its owning
  directory would exceed 20 such files; `SoT/PROJECT_STRUCTURE.md` requires a
  semantic subdomain then. Reviewers verify actual ownership and
  extract-on-touch for legacy flat files, which path checks alone cannot
  determine.

## Embedded database migration (ADR-0106)

SQLite storage changes must pass the persistence, session/sqlitecontracts,
application database runtime, native launcher and stack/storage behavior tests.
Coverage must include independent-connection queue claim exclusivity, JSON null
and integer preservation, durable history after restart, immutable hold/vault
identities, read-only SQL and local-file isolation, live backups and offline resets.
Run the PostgreSQL→SQLite→PostgreSQL integration fixture against a disposable
PostgreSQL instance (`WHARNEX_MIGRATION_TEST_POSTGRES`), including legacy column
order/history. Verify count/content parity, active-owner refusal, unknown-schema
refusal and no overwrite. Never use a live application's data as a destructive test.
