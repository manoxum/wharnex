# ADR-0105 — Native (non-Docker) desktop distribution under `desk/`

Status: Accepted by explicit operator request, 2026-12-08.

Wharnex keeps the Docker stack (`compose.yml`, `make build`, `make start`) as its
primary runtime. In addition, `desk/` builds Windows and Linux packages and runs
the same instance outside Docker. It was migrated from the standalone
`manoxum/wharnex-desk` repository, which vendored a copy of `services/`.

## Decisions

- `desk/` is an isolated tree (`launcher/`, `supervisor/`, `desktop-shell/`,
  `installer/`, `config/`, `scripts/`). Nothing under `desk/` is imported by
  `services/`, and the Docker lifecycle never reads it.
- The native build compiles directly from `services/backend`,
  `services/frontend`, `services/webapp` and `services/desktop`. There is no
  second copy of `services/` and no patch list.
- Platform differences (Windows) live in the backend as build-tagged pairs
  (`*_unix.go` / `*_windows.go`): disk usage and device id (`sandboxenv`),
  process detach (`selfevolution`), directory access checks (`buildhost`). On
  Unix the behaviour is identical to the previous direct `syscall`/`unix`
  calls, so Docker mode is unaffected.
- Build output goes to `desk/dist/` (git-ignored). The web build uses an explicit
  Vite `--outDir` there, so `services/*/dist` and the root `dist/` are never
  replaced by a native package build.
- Release project name stays `wharnex-desk`: tag `wharnex-desk-v<VERSION>`,
  assets `wharnex-desk-<ver>-<os>-<arch>.<zip|tar.gz>` and `SHA256SUMS`, published
  to `manoxum/wharnex` with `--latest=false`. The updater only considers tags
  with that prefix. Install/data directories, the systemd unit and the
  `WHARNEX_DESK_*` variables are unchanged. Package version is the root `VERSION`.
- Updater transition: only `repo` in `version.json` changed
  (`manoxum/wharnex-desk` to `manoxum/wharnex`). No binary release existed in the
  old repository, so there is nothing to migrate.

## Exceptions to repository rules

- `AGENTS.md` section 11 (containerized tooling): the native build produces
  host binaries, Windows cross-compiles and an Electron package, so it runs on
  the host by design. It is human-invoked (`make desk-*`) and is not part of
  `make build`/`make check`.
- The 200-line new-file cap (`SoT/CODE_QUALITY.md`) is not applied retroactively to
  the migrated launcher/supervisor/Electron sources; further changes there should
  split by concern.
- Host-only limitations of the native mode (no Docker-stack self-evolution, no
  `terminald`/`hostpty` bridge helpers) are documented in `desk/README.md`.

## Windows terminal and runtime configuration amendment — 2026-12-08

Native Windows human terminals use ConPTY with Git Bash, selected automatically
from Git for Windows or explicitly through the native settings surface. Linux
keeps its existing PTY implementation. No WSL path translation or new host-direct
planner authority is introduced. Optional Docker configuration and diagnostics
remain available after first setup. A successful daemon probe controls Docker
navigation visibility independently from the selected execution sandbox.

## Embedded storage amendment — 2026-12-08

ADR-0106 replaces the PostgreSQL process in new native installations with embedded
SQLite. Existing clusters are retained in compatibility mode until verified offline
migration. The launcher selects required dependencies and supervisor processes for
the chosen engine; the migration/backup tool is packaged on both platforms.
