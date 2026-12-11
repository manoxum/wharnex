# ADR-0107 — Incremental backend domain boundaries

Status: accepted for implementation, operator authorization 2026-12-08.

## Context

The source-layout gate identifies six existing Go directories above the
20-file limit: application orchestration, sandbox, sessions, HTTP transport,
self-evolution and UI-testing HTTP transport. Their shared-package private
state makes a directory-only relocation unsafe. The operator authorized
responsibility-based extraction after the functional corrections.

## Decision

Extract coherent capabilities into Go subpackages, retaining the owning
package's public composition API. Packages expose named contracts and never
import their parent. Tests move beside the capability they exercise; private
integration tests remain with orchestration until its boundary is extracted.
No callbacks, generated forwarding forest, symlinks, build exclusions or
quality-gate exceptions may substitute for real domain separation.

Start with deterministic self-evolution activation classification and the
UI-testing pending exchange store. Classification keeps its patch parsing and
component selection together. Exchange persistence retains its JSON shape,
paths, TTL, bounds and consume-once semantics across a backend restart.

Continue with session persistence/state, sandbox terminal/runtime adapters,
HTTP feature handlers and application request/execution orchestration. Each
extraction must identify a cycle-free API before moving code. The application
composition root remains responsible for wiring ports and lifecycle ownership;
transport and adapter concerns do not enter domain contracts.

## Compatibility and validation

Public routes, persisted identities, execution policy and approval boundaries
remain unchanged. Run the affected Go package tests and race detector for each
extraction, then the complete Go gates and source-layout gate. A partial
extraction is reported as partial; the gate is never relaxed to hide remaining
legacy directories. Upstream changes introduced by a pull are attributed
separately from this work.

### Sandbox extraction sequence

Workspace/terminal contracts move to an executor-owned contracts package. The
host-shell domain owns command preparation and scoped history; the PTY bridge
owns ephemeral frames, durable shells and reconnect generation. The sandbox
composition keeps its published runner APIs through type aliases and narrow
entry points. Neither package receives a planner or an execution approval port.

Isolated workspace copying and Go dependency hydration are separate sandbox
capabilities. Source and dependency copying share one filesystem boundary, not
a parent-package callback. Existing workspace paths, remote sanitization,
cache readiness markers, sentinel error identity and approved network gates
retain their compatibility spelling and semantics.

The per-project execution queue becomes an application component owning its
mutex, capacity, waiters and tickets. Orchestration receives its FIFO acquire,
release and capacity API; integration tests observe a bounded waiter count
instead of accessing the component's mutex/map. The queue schedules work and
never executes commands. Existing per-project fairness, cancellation, dynamic
capacity and once-only release semantics remain unchanged.

Runner adapters compose in `sandbox/executor`. Execution contracts live in
`sandbox/contracts`; patch strategy uses an argv executor interface and stream
capture owns its synchronized buffer. The sandbox package retains shipped
factory/type entry points, rather than duplicating adapter behavior. Human
terminal capability remains a separate interface from the protocol runner.

Go dependency recovery plan transformation moves to `app/dependencyhydration`.
It receives a plan and never executes it. Explicit human approval remains in
RetryDependencyNetwork; only the injected `go mod download` operation receives
network access, while build/test/vet/list remain offline. Preserve the 900s
hydration bound and the existing protocol/policy acceptance tests.

Repository history and immutable request snapshots own read-only Git queries,
private-index captures and request-base anchors in separate sandbox domains.
Pending-candidate replay depends on a named tree-merger port; sandbox composes
that port with its existing conflict-aware merge implementation. This retains
structured conflicts, exact patch bytes and the unsupported-Git fallback without
introducing a parent-package dependency. Synthetic Git identity, persisted refs,
managed-path exclusions and local-only fetch semantics remain unchanged.

Host Git socket and GitHub credential operations are executor adapters. The
application depends on a typed host-Git transport port; command startup composes
the adapter. An absent adapter fails closed for bridge/release operations, while
ordinary local Git operations retain their direct local implementation. The
application never resolves release credentials or opens a host socket itself.
