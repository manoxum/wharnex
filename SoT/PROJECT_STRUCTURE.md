# Project Structure SoT

Production code stays under domain-aligned service roots:

- `/services/frontend` — React Desktop/local workspace UI.
- `/services/webapp` — independent React + Tailwind paired remote-management UI.
- `/services/backend` — Go orchestration/API core.
- `/services/desktop` — Electron native composition shell and narrow desktop bridge.
- `/desk` — isolated native (non-Docker) Windows/Linux distribution: launcher, supervisor, Electron shell, installers, config and build scripts. It compiles `/services/*` in place and owns no copy of them (`adr/ADR-0105`).

Cross-cutting schemas live in `/schemas`; normative documents live in `/SoT`; container execution assets live in `/docker`; repository automation lives in `/scripts`.

## Domain ownership for implementation

Every new or extracted project-owned source or test file MUST have a domain
directory beneath its service's source root. A domain is the product capability
that changes the file (for example `window`, `chatgpt`, `agent`, `editor`,
`orchestrator`, `project`), not its language, framework, or generic role. Keep
the domain's implementation and focused tests together. Any directory with
more than 20 project-owned implementation and test files MUST be divided into
named subdomains, each owning a coherent capability. Count production and test
files together, across implementation extensions; configuration, documentation,
fixtures and generated files do not count. Apply the same limit recursively:
a subdomain that grows past 20 files also splits by responsibility. Existing
overfull directories are migration debt; no new file may enlarge one, and a
change touching an overfull concern MUST move that concern and its tests into
the appropriate subdomain. Do not create a directory solely to satisfy the
count while placing unrelated files inside it.

- Desktop native code: `/services/desktop/<domain>/<subdomain>/` when the
  domain exceeds the 20-file limit. `main.mjs` remains the Electron composition
  entry point; ChatGPT account, transport, DOM and session code lives under
  distinct `chatgpt/` subdomains; Agent scheduling, orchestration, automation
  and supervision live under distinct `agent/` subdomains. Small cohesive
  domains MAY keep files directly under `/services/desktop/<domain>/`. New
  root-level Desktop helper files are forbidden.
- Backend Go code: `/services/backend/internal/<domain>/`; executable entry
  points stay under `/services/backend/cmd/<command>/`.
- Desktop and paired web UIs: `/services/frontend/src/<domain>/` and
  `/services/webapp/src/<domain>/`, with each feature's components, hooks,
  state, and tests in its own domain. A technical directory such as
  `components/` MAY remain as an existing container but MUST contain a named
  feature directory before new feature files are added.
- Repository tooling: `/scripts/<domain>/` for new implementation scripts;
  established command entry points may stay at `/scripts/` and delegate to
  domain-owned modules.

Service entry points, package/build configuration, runtime-required preload
files, generated or vendored output, schemas, migrations, and normative
documents keep the locations required by their consumers. Existing flat source
files are migration debt, not an invitation to add siblings: when a concern is
touched, extract or move that concern and its focused tests into its domain in
the same change. Relocation MUST preserve wire, persisted-data, and runtime
compatibility, and tests MUST continue to be discovered by the service gate.
Avoid catch-all `utils`, `helpers`, `common`, and `misc` directories: a truly
shared module belongs to the domain that owns its contract, with cross-domain
imports using that contract.

## Recursive domain composition

A multi-file domain MUST expose a narrow entry point for its owning service
or parent domain. The service composition root imports that domain entry
point; the domain entry point imports or explicitly re-exports its subdomain
entry points; each subdomain reaches its own leaf modules. This keeps the
composition root from listing every leaf file and makes ownership visible in
the import graph. Prefer named exports and purpose-specific factories over
unrestricted `export *` barrels. Direct cross-domain imports are permitted
for a specific contract, but a convenience barrel MUST NOT hide a forbidden
architecture dependency or create a cycle. Preserve lazy imports and
initialization order when changing a runtime entry point. Existing long import
preludes migrate by domain when touched.

The Desktop composes through one composition context
(`services/desktop/composition/context/`). `main.mjs` only starts
`composeDesktop()`; ordered stages under `composition/entry/stages/` run each
domain factory over the context and provide its outputs back to it, so a
factory receives every dependency by name without a parameter list being
threaded through the entry point. A stage MUST provide a name at most once
(redefinition throws), MUST ask for a dependency a later stage provides through
`late()` rather than a hand-written forwarder, and MUST keep state access behind
the live views in `composition/state/views.mjs`. Stage-local overrides are
reserved for real renames, deliberately narrowed callbacks and generic names
that must not enter the shared context. `composition/entry/graph/graph.test.mjs`
composes the real Desktop against an inert Electron stub, so a missing
provider, a collision or an initialization-order fault fails the test suite
instead of the next launch. Source-level tests read the flattened composition
through `composition/entry/source.mjs`, never `main.mjs` directly.

For CSS, `styles/index.css` imports ordered domain or cascade entry points,
which import their own subdomain sheets recursively. Aggregators MUST keep
the effective rule order, layers, asset resolution and output CSS unchanged
when the work is only structural; group names alone never justify reordering
the cascade. Go packages already provide entry points through exported APIs:
the command/application composition layer calls package functions, and no
synthetic Go barrel file is required.

File-size limits, the extract-on-touch rule for legacy oversized files, and
continuous-refactoring expectations are defined in `SoT/CODE_QUALITY.md`.
Frontend styling direction (incremental Tailwind CSS migration) is defined in
`SoT/FRONTEND_STYLING.md`. See `adr/ADR-0066`.

Desktop frontend project-owned CSS has one home, `/services/frontend/src/styles`, organized by
domain rather than dropped at the root of `src`:

- `/services/frontend/src/styles/index.css` — single entry point imported by `main.tsx`; new sheets register with their domain aggregator.
- `/services/frontend/src/styles/theme` — design tokens and Light/Dark appearance.
- `/services/frontend/src/styles/base` — resets, element defaults, shared primitives.
- `/services/frontend/src/styles/domains/<surface>` — each product surface owns its styles; no CSS file sits directly in the `domains` container.
- `/services/frontend/src/styles/vendor` — overrides for third-party DOM (Monaco, xterm, Quill).

Creating a `.css` file at the root of `/services/frontend/src` is forbidden.
The six legacy stylesheets already there are frozen: no change adds rules to
them, and anything extracted from one lands in its proper `styles/` domain.
Writing a CSS file at all is the fallback — styling expressible as Tailwind
utilities belongs on the component.

Every linked project root also has an engine-owned `/VERSION` file. Wharnex creates it when missing and is the sole writer; planner patches must never target it. The canonical stored form is four numeric components prefixed by `v` (`vA.B.C.D`).

## Backend domain extraction — 2026-12-08

`selfevolution/activation` owns pure patch/path-to-runtime-component
classification; transaction orchestration calls its named API. Terminal runtime
subdomains and history changes activate the durable terminal sidecar as well as
the backend, including paths reported with Windows separators.

`uitesting/httpapi/exchangequeue` owns pending issued exchange storage and
consume-once restart recovery. HTTP routes compose that API without moving
request decoding, browser authority or credentials into the storage package.
The persisted JSON and filenames remain compatible. ADR-0107 governs the
remaining incremental package extractions.

HTTP transport composes browser-task lifecycle, Git, bounded event/PTY streams,
paired remote Desktop controls and knowledge through their own route entry
points. HTTP response envelopes, request observation, origin policy, snapshot
validators and preview headers stay in their owning transport subdomains.
Pairing authorization remains outside the composed routes. Moving controls to a
lazy tool's final toolbar must preserve their React identity and open menus;
the shared panel chrome moves one stable portal host instead of remounting it.
Primary tool canvases and task canvases do not use supporting-panel overlays.

### Sandbox runtime domains

`internal/sandbox/contracts` owns workspace and human-terminal contracts and
the shared containment check. `hostshell` prepares native commands and scoped
history; `ptybridge` owns the sidecar connection, generation and ephemeral
replay. `workspacecopy` builds the isolated source tree; `filecopy` enforces
the bounded dependency-copy boundary; `godependencies` owns offline module
inventory, hydration and private-cache merging. Runner composition remains in
`sandbox`; dependency acquisition and human PTY authority remain separate.

`terminalcontainers` owns transient Docker-terminal reclamation and ownership
proofs; it cannot delete the durable Compose sidecar. `app/executionbase` owns
archive evidence and missing-file hydration for immutable request execution.
The application resolves session/plan metadata before calling that narrow API.

`app/executionqueue` owns per-project FIFO admission, capacity and cancellation,
including queue lifecycle reporting through its event-sink port. It schedules
Agent work without receiving a runner, planner or policy implementation. The
application revalidates session/approval state after obtaining a slot.

`repositoryhistory` owns commit/ref/file/delta queries; `requestsnapshot` owns
immutable request-base captures and anchors. `patchreplay` computes exact replay
patches through a tree-merger port composed by sandbox. The existing structured
conflict and unsupported-Git fallback contracts remain at that composition.

`app/gitremote` composes ordinary local Git operations through a host transport
port for socket and credential-owned release operations. Command startup wires
`gitops/hostbridge.Transport`; application orchestration neither opens a socket
nor resolves credentials. A configured bridge failure never retries locally.

### Shared appearance contract

`services/shared/appearance` owns the pure primary-fill and foreground resolver
used by the Desktop frontend and native bootstrap/setup. It imports no service,
transport or runtime concerns. Desk staging includes this same module, keeping
colour decisions consistent without a frontend build at installation time. The
frontend image receives this narrow source directory as a named build context;
frontend/Desktop build fingerprints and the source fingerprint include it.

Linked-project runtime state belongs outside source trees under `~/.wharnex/<project-name>/`; ownership, migration and collision handling are defined in `SoT/PROJECT_STATE.md`.
