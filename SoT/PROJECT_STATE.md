# Per-project runtime state

Wharnex stores a linked project's private runtime state in the current user's
`~/.wharnex/<project-name>/`, outside the project tree. Project name means the
basename of the canonical project directory, not an untrusted configuration
value. Opening, creating or restoring a project initializes this state before
context capture. Attachments, CLI task registries and terminal history resolve
through the same project-state contract. No project-local replacement symlink
is created.

A private `.wharnex-project` file records the canonical owning project path.
A companion filesystem identity allows a renamed/moved directory to retain its
state under its original state name, only after the former root has disappeared;
copies and existing other roots cannot claim that state.
If another project owns the name, or a global account/configuration directory
already occupies it without a project ownership record, append `-` and the first 16 hexadecimal
SHA-256 characters of the canonical project path. Reopening resolves the same
location. Never claim an existing directory without a valid ownership record,
or follow symlinks in the state root or runtime-owned subdirectories. State
directories are private (0700); new attachments and ownership records use 0600.

For existing projects, initialization moves the legacy `.harness` directory to
the external location with an atomic rename, preserving its contents. Failed
moves, including cross-filesystem renames, stop initialization with actionable
source/destination context and preserve the source. If both locations exist,
stop for reconciliation without overwriting either. The one exception is a
residual `.harness`: when the project's owned external state exists and
`.harness` contains nothing but real `logs/` and/or `run/` directories with no
`run/*.pid` record, there is no durable or live state to reconcile. Other tools
use that directory name for their own logs and locks. The external state is then
authoritative and the residual tree MUST be left untouched. Any other entry
remains a conflict. Backend, lifecycle scripts and Desktop apply the same rule.
A bounded migration lock
serializes initializers; an abandoned lock requires operator attention.
The legacy `.harness` context exclusion and Git ignore rule remain compatibility
protections. Runtime state is never project source or planner-editable content.

The Wharnex checkout uses this same location for stack state, bridge sockets,
PID files, logs, build caches and self-evolution transactions. Lifecycle scripts
resolve and migrate state before starting services. Compose retains the host
home mount, so absolute external paths remain valid in the backend and durable
terminal service. Existing environment-variable and Compose identities remain
compatibility boundaries; their state-directory values are regenerated.

The Desktop, terminal service and Compose application services must be shut
down before the first migration. A runtime with live Desktop/terminal PID
records is refused before its
legacy state moves: existing processes still hold absolute socket/history paths.
Read-only lifecycle lookup can address legacy state to stop the former install;
ordinary initialization never leaves an alias or silently moves a live runtime.

An unfinished self-evolution transaction also blocks legacy migration. Settle
it with the previous runtime first; physical relocation waits for
a quiescent checkout, because old detached workers retain absolute state paths.
Builds may stage a replacement using the bound legacy storage generation.
First activation waits until the physical migration is safe.
Downgrading to an older build requires restoring its former runtime location.

Existing explicit profile/cache overrides that point inside this project's
former runtime are rebased in memory. Custom external locations remain valid;
configuration files and browser/CLI credential contents are never inspected or
rewritten as part of that path normalization.

## Refactoring boundary

State lookup/migration, runtime override normalization, session restoration,
rollback generation, transaction records and test fixtures now have dedicated
modules. Remaining orchestration/scenario bodies in
`services/backend/internal/app/service.go`,
`services/backend/internal/app/service_test.go`,
`services/backend/internal/selfevolution/manager_test.go`, `scripts/stack.sh`,
`scripts/build-cache.sh` and `scripts/deps-cache.sh` retain legacy file-size debt for subsequent
concern-by-concern extraction. Existing overfull directories gain no new leaf
implementation/test files; the new modules live in named subdomains.

## Live lifecycle transition

`make build` and other ordinary lifecycle commands MUST stage a replacement
without requiring an active Desktop or durable human terminal to stop. Runtime
lookup (`--runtime`, and its read-only `--locate` counterpart) selects the legacy
state when live PID records or unfinished self-evolution make a move unsafe.
Strict migration still refuses that move. A build never kills terminals to
satisfy the migration guard.

While that generation is bound, `make build` builds the artifacts and runner,
reports activation as pending, and preserves the running application. `ensure`
may reuse the existing containers; explicit replacement activation fails locally
instead of mixing new services with old native terminal processes. The source
fingerprint is not marked activated until the transition completes.

Automatic startup (the OS launcher and `make start`) MUST reuse the last
available runtime while this migration is blocked, without building or stopping
the Desktop. It MUST report that activation is pending and retain the old source
fingerprint. Without a previous usable build, startup fails with migration
guidance. Explicit `make build` may still stage artifacts. A successful build
exit alone is not proof of activation: startup MUST check the successful source
fingerprint before announcing a new version or restarting into it. Once the
migration guard clears, normal fingerprint validation and activation resume.
An unfinished self-evolution record is never cleared merely to enable startup.

The lifecycle exports `WHARNEX_DEFER_PROJECT_STATE_MIGRATION=1` for that storage
generation and includes it in the Compose backend environment. Backend, Desktop
and child build commands then consistently use an existing plain `.harness`
tree, without creating a new legacy tree or merging conflicting states. Projects
with no legacy state still initialize under the user's `.wharnex` directory.
After a complete shutdown, the next lifecycle entry without that bound generation
migrates the state normally. This compatibility period preserves old processes'
absolute history, attachment and socket paths during the first rollout.
