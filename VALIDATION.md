## 2026-12-03 — Persistent profile removal, preferred accounts and card actions

- The removal regression fails before the fix: disk discovery and a stale renderer seed recreate a forgotten named profile. The native label registry now persists bounded removal exclusions and a per-engine preferred profile, with additive v1 fields. Explicitly saving the same profile restores it; ordinary discovery cannot. Removing a preferred profile resets the preference. Import capacity counts active profiles rather than retained history directories. Native removal/default tests verify restart persistence, stale seeds, invalid IDs, one-time migration and unchanged history files.
- The drawer now offers a preferred-account select. New chats and explicit engine changes capture that profile; existing chats, native home directories and credentials remain unchanged. Both native and browser compatibility paths persist removal/default choices. Errors in removal are reported on the account row. Account actions use shared workbench buttons in equal-height two-column grids, with a highlighted active state and separate confirmed destructive actions. No CSS file or legacy rule is added.
- Final focused frontend verification passes 66 tests across ten files. Final TypeScript and scoped ESLint pass, including a separate action-confirmation test. Full frontend execution reports 1,616 passing tests and three failures: the native-removal regression was added while its worker retained pre-fix code and passes in final fresh runs; the archive composer timing assertion passes on fresh current and baseline runs; the unchanged Claude hook EPIPE reproduces on baseline. No assertion was weakened: ambiguous account-name selectors now target the existing account detail buttons because the new select legitimately repeats the same labels.
- Production frontend build passes. Full Desktop build/check passes 1,147 tests. Later native migration/slot-release regressions pass in fresh focused runs as well. Full lint retains the three unchanged Drawio errors. All six new implementation/test files remain below 200 lines. The maintained account registry implementation moved beneath profiles/, with its old module retained only as a named forwarding entry point.
- An SSR preview rendered successfully, but this session has no available browser surface, so visual screenshot QA remains unverified; the temporary preview server was stopped. No live credentials, account sessions or project histories were read or removed for these tests. The running application has not been redeployed during this change.
- Temporary sharing requirements are recorded separately: owner-online scoped session, deadline and token allowance ending at the first reached limit, then a highlighted blocked recipient account until explicit removal. Actual remote execution/transport and recipient controls remain pending the requested execution-scope selection. A new regression also confirms the existing permanent export rejects temporary limits rather than silently exporting unrestricted credentials. These requested remote features are not reported as implemented.

## 2026-12-02 — CLI restart activation and Git-only bridge isolation

- Reconciled the pending CLI work: the previously running Desktop still dated from 19:35 UTC, before the account handlers were added. The source/build fingerprint matched the published code. A normal restart loaded a tracked Desktop at 23:38 UTC; the native terminal daemon remained the same live PID (19345), and Compose services stayed running. Original account names remain unavailable pending the operator's account-to-name mapping; no names or credentials were invented or changed.
- The restart exposed an inherited `HARNESS_HOST_PTY_SOCKET` collision: the Desktop-owned Git bridge tried to listen on the durable terminal's already-owned socket. The new regression fails on that inherited value before the fix. The launcher now passes both an explicit empty `--socket` and an empty compatibility environment variable while retaining the exact Git socket and host HOME behavior.
- All three focused host-Git tests pass. Full Desktop build/check passes 1,141 tests and resolves the Electron runtime. A real compiled bridge smoke test starts the Git-only listener with an occupied inherited PTY socket and confirms the original listener stays available. The first smoke fixture exceeded the platform Unix socket path limit under the configured TMPDIR; rerunning the identical boundary check in a short isolated /tmp directory passes. Fixtures and their listeners are removed after verification.
- No backend or frontend implementation changed, so their gates are not applicable. The existing durable PTYs were not closed or replaced. The remaining name restoration task is still pending user input; activation and the independent CLI restart defect are handled.

## 2026-12-02 — Profile IPC version compatibility and account-scoped quota holds

- The exact missing-handler error is reproduced by the profile sync test with a new preload API and an older main process. The live Desktop process began at 19:35 UTC; the profile IPC source changed at 19:55 UTC. A fresh-process test confirms both profile handlers are registered and reject untrusted senders. Compatibility now applies only to the two exact missing-handler errors, retaining browser labels until the next Desktop process migrates them. Real disk/trust/validation errors still fail visibly.
- A second red regression invokes the old terminal's quota callback after switching the same chat to another profile; it previously restored the old limit. The callback now rechecks live chat ownership, and newly recorded holds carry engine/account identity. Banner, composer controls and automatic resume share one scope predicate; current live allowance can supersede historical terminal limit text, and legacy unscoped records require live exhaustion evidence. The timer rechecks the account before continuation.
- Focused frontend verification passes 54 tests across 11 files. The new Desktop handler-registration test passes. Final TypeScript and scoped ESLint pass. Full lint retains the same three unchanged Drawio errors. The file-size check passes all 11 new implementation/test files. Oversized App timer orchestration and ChatPanel banner ownership are extracted into focused CLI/hold modules; no legacy stylesheet rules are added.
- Full frontend verification completes with 416 passing files / 1,613 passing tests and one failure in the pre-existing global-file-library navigation fixture. The same fixture reproduced on the prior isolated baseline; none of its assertions were changed. Production build passes. There are no new failing tests. No Go or Desktop production code changed in this correction, so backend gates and a repeat of the unchanged Desktop suite are not applicable; the new trusted-handler registration regression ran directly and passed.
- Implementation is committed and pushed as `9323dcf6`. No credential files, native chat histories or PTY output were changed. The running Desktop was not restarted during diagnosis; loading the new frontend gives compatibility behavior, and reopening Desktop loads the actual new native handlers.

## 2026-12-02 — Offline startup, durable account names and reboot recovery

- The supplied startup log fails at the required network namespace, after the local services become healthy. The new executable shell fixture reproduces exit 95 without a host route; it passes after configuring an explicit namespace IPv4 network and disabling automatic TCP/UDP listener discovery. The Linux isolation requirement and fail-closed helper handling remain intact. Focused Desktop regression coverage passes 22 tests.
- Account labels previously lived only in origin-scoped browser storage. The new atomic, serialized machine registry migrates surviving custom labels, rejects unsafe input/symlinks, preserves other engine/window writes and never opens credentials. The composer and accounts drawer share label subscriptions; failed writes preserve the dialog/cache. The original spelling cannot be reconstructed if all prior browser copies have already lost it.
- The reboot fixture reproduces `resume` with the screenshot's invented UUID. New Codex chats/engine switches no longer invent native IDs. Relaunch verifies the selected account/project's native metadata first; unique native names may repair legacy placeholders, and an explicit human picker handles unresolved legacy identity. Missing/ambiguous records preserve the chat and cannot select the latest conversation or start fresh. A separate regression keeps newly created PTYs from adopting another chat's live process while awaiting their own native identity.
- Final focused frontend verification passes 59 tests across 13 files, including the final ownership and delayed-label-hydration regressions. Typecheck and production build pass. The full frontend run passes 411 files / 1,602 tests, with two failures: the global file-library navigation fixture and the unchanged Claude hook `EPIPE`. Both reproduce on an isolated archive of baseline `a07abec6` with the same dependencies; the first baseline attempt passes, confirming their intermittent nature. The full run began before the last two regression additions; the final focused run verifies those additions against the final implementation.
- Full Desktop `npm run check` passes all 1,139 tests. Scoped ESLint passes for the changed frontend surfaces. Full lint retains three errors in unchanged Drawio files (two unused fixture parameters and one control-character regex); those files are identical to baseline. No assertion or gate was weakened. The 200-line check passes for all 22 new implementation/test files before committing; the touched oversized App extracts engine switching into its CLI domain.
- Validation ran inside containers. Initial backend-hosted checks were interrupted by an application rebuild and were rerun in an independent verification container. No physical reboot, live disconnection, credential migration or Desktop rollout was performed. The updated Desktop must be reopened to load the new main-process/preload code. Old chats without provable native identity may require the explicit session picker; already-lost labels may require a one-time rename.
- Publication requested by the operator: the offline fix is `a07abec6`, and durable account/session/composer fixes are `bc80b200`, both pushed to `origin/main`. A final general commit includes the remaining native-task precedence fix, changelog and this validation record. GitHub authentication uses the operator's existing host keyring through normal Git; no credentials were copied or logged.

## 2026-12-02 — Codex recovery conversation ownership

- Two new regression tests fail before the fix: recovering a known Codex UUID with an unset metadata pin invokes `resume --last`; recovering without identity also selects the latest account conversation. The launcher now requires an exact UUID for Codex recovery and never starts a fresh conversation after a failed resume. The old fallback test is replaced by stricter no-invocation/no-recency/no-fallback assertions to match ADR-0100's amended recovery contract.
- Six focused renderer files initially pass 42 tests. The final continuation file passes nine tests, including shell liveness when identity is unavailable. The shell regression intercepts both `mkdir` and `codex`: the real generated launch command makes exactly one resume call for the expected UUID after a simulated writer conflict, without touching actual accounts or executing Codex. No live terminal was closed and no native lock was removed.
- Typecheck and production build pass. Full lint retains the three baseline Drawio errors. The expanded focused run reports 43 passing tests and one `spawnSync /bin/sh EPIPE` in the unchanged Claude hook fixture; the same hook test fails alone. `cliActivityFlags.ts` and its test are unchanged against `f6eacdeb`; no hook assertion was relaxed.
- Baseline attribution uses an isolated archive of the unmodified `f6eacdeb` frontend with the same dependencies. All three failing AgentWorkspace cases and the Claude hook EPIPE reproduce there; the chat-overflow navigation test passes there and remains separately tracked. The long current-tree suite began before the final shell-liveness guard, so its cached-module result for that new test is reconfirmed through a fresh focused process rather than changing assertions.
- The full run finishes with 403 passing files / 1,588 passing tests and six failures. A fresh final recheck passes all 30 launch/continuation tests (including the nine continuation tests); the navigation overflow test still fails. Four full-run failures reproduce on the unmodified baseline; the shell-liveness failure came from the pre-fix cached module and passes in fresh final runs. The remaining navigation failure is not attributed to this recovery change and is not suppressed.
- This removes a Wharnex recovery trigger, not the upstream ownership mechanism. The reported native banner also has upstream retained-writer reports (https://github.com/openai/codex/issues/55810 and https://github.com/openai/codex/issues/54738). The screenshot's actual owner and live resolution remain unconfirmed. Existing chats lacking usable native identity now stop recovery instead of selecting another account conversation; initial launches and account/permission boundaries remain unchanged.

## 2026-12-02 — Native CLI tasks and Codex title regression fixes

- Before the fix, `node --test services/desktop/cli-usage/subagents/task-registry.test.mjs services/desktop/cli-usage/session-transfer/metadata.test.mjs` reproduces both symptoms: an empty registry erases confirmed native tasks, and a Codex name in the middle of a large native index returns an empty title. Both regressions now pass. A separate red/green check prevents empty registries from reviving tasks older than the cycle's UTC creation filename.
- The complete native-reader suites pass (31 tests), including both engines through `readSubagents`, registry precedence/identity, exact-session title renames, incomplete metadata, symlink rejection and Claude's long-session title scan. Desktop `npm run check` passes 1,134 tests. The focused renderer suites pass 16 tests for native title polling, background ownership and work-cycle/registry handling.
- Frontend typecheck and production build pass. The full frontend suite finishes with 406 passing files / 1,588 passing tests and the one pre-existing global-file-library failure. Full lint reports three pre-existing Drawio errors (`DrawioPreview.test.tsx` unused arguments and `drawioModel.ts` control-character regex). The global-file-library test also fails alone; frontend sources are byte-identical to the initial `f6eacdeb` baseline (`git diff --quiet f6eacdeb -- services/frontend`). No check was weakened and no frontend implementation changed.
- The bounded metadata-line reader is shared by the native title selectors; every touched implementation/test remains below 200 lines, under its domain's file-count limit. ADR-0104 and UI_UX document empty-registry precedence and current-cycle bounds. No credential, actual native transcript or PTY output was used as test data. Desktop restart is needed to load the reader changes; deployment and a live reproduction of the reported Claude title issue remain unverified.

## 2026-12-02 — CLI work tracking and completion review

- Final `make build` completes with reconciled backend/frontend/webapp and preserved durable services; final Desktop suite: 1,131 tests pass. The build includes the final title-reader and static instruction entry point.
- Full frontend run: 402 files / 1,580 tests pass; five files / six tests fail. Three UI failures reproduce on unmodified d054b349 (global library, empty FIFO, transcript scrolling). GitDrawer timeout, chat overflow lookup and the unchanged Claude hook test's `spawnSync /bin/sh EPIPE` pass in isolated checks on both baseline and final code. The two AgentWorkspace failures remain present in both. Existing assertions and timeouts are preserved.
- Final full normal and race Go runs report the same three previously observed PTY timing failures; no data race is reported; the changed read-only Git domain passes normally and under race detection. `go vet ./...` passes. Full frontend lint retains three unchanged Draw.io errors; all changed frontend files pass lint.

- Title follow-up: six native regressions pass, including a Claude title between large message records and later renaming. Eighteen focused frontend checks pass, including delayed generated titles for both engines and exact background-chat routing. The real active Codex session was read through the same worker API using title/identity metadata only; it returned its native name correctly without credentials, message bodies or a newest-session guess.

- Desktop full syntax/security/regression check: 1,130 tests pass. Native work/registry/identity tests cover both engines, completion/interruption, typed tasks, exact active rollout ownership, ambiguous processes, cycle mismatch, symlinks and invalid task statuses.
- Frontend focused checks: 38 tests pass for task reset/rollback, incremental work, registry ownership, exact Git SHA comparisons, native activity ordering and session identity. Four browser regressions pass for tasks, green/idle chat state, native summary, committed/pending diff navigation and narrow composer geometry; the three work/activity cases pass again after reconnect guarding. The review screenshot was inspected.
- Frontend typecheck passes. Changed-area lint passes; the full lint reports three pre-existing errors in DrawioPreview.test.tsx and drawioModel.ts, outside this delivery. No assertion, test timeout or gate was relaxed.
- Read-only Git domain tests pass normally and with the race detector. They assert both committed and pending diffs return real content without running external diff/textconv helpers. Go vet passes. The earlier full race run retains the three known PTY baseline timing failures documented with the terminal-history delivery.
- Refactoring pass: native work parsing/registry reads and frontend lifecycle/store/registry/review/UI are focused domain modules, every new implementation/test file stays below 200 lines and domain directories stay below 20 files. Static launch instructions have a narrow entry point independent of UI observers. Touched oversized Git log functions were extracted to the existing preview module. New UI uses Tailwind and shared dialog/popover/diff controls; no styling exception or dependency was added.
- Compatibility and limits are documented in ADR-0104: preserved PTYs, opaque credential boundary unchanged, task compliance is explicitly observed rather than assumed, truncated/missing data labelled, read-only Git comparison does not attribute concurrent edits to a model. Desktop restart loads the native reader update; existing CLIs receive task instructions on the next composer request.

## 2026-12-02 — Human-only terminal history

- Real interactive Bash and Zsh tests verify that runtime-marked multiline commands are absent from native and Wharnex history, recognized historical CLI launch records are hidden, and manual commands survive. Existing Bash/Zsh history/navigation integration tests pass.
- Frontend internal-input round-trip and terminal reconnect/keyboard tests: 13 pass. Typecheck and changed-area lint pass. The programmatic run-request concern was extracted from InteractiveTerminal; its implementation remains under 200 lines.
- Go vet passes. The normal full Go run reports the existing `TestHostPTYBridgeKeepsShellAliveAcrossClientDetach` timeout. The exact test also fails on unmodified commit d3c7497c in an isolated worktree, confirming baseline attribution; no assertion or timeout was changed.
- Existing durable PTYs are preserved; updated Bash/Zsh initialization applies on reopening the terminal. Recognized legacy runtime entries are filtered on native recall without deleting manual history or writing the OS-wide history file.

## 2026-12-02 — Native subagent monitor

- Final `make build` completes with healthy services. The long frontend run reported 396 passing files and three failures: the previously observed lazy-library timing failure plus two files whose new tests met modules cached before edits. The same three files and the new transcript-follow test pass on the stable final tree (four files / 39 tests), without loosening any checks.

- Native reader/security tests: seven pass for Codex/Claude exact-session discovery, descendant/worktree ancestry, completion, foreign-agent rejection, symlink/index escapes, untrusted IPC, visible-text filtering and bounded/truncated transcripts. Desktop full check: 1,125 tests pass.
- UI regressions cover working/completed counts, explicit unavailable state, both engines, account-change races, serialized reads, hidden-document polling and following/pausing a live transcript. Combined terminal-focus and monitor coverage: 24 passing tests.
- Six browser regressions pass, including opening both engines' subagent transcripts, tool-detail disclosure, Escape, preserved drafts, independent panes and non-overlapping composer controls. A 1470×900 transcript screenshot was visually inspected.
- Frontend typecheck, changed-area lint and the 200-line new-file gate pass. The read-only monitor contract is recorded in ADR-0103. Native IPC requires restarting the Desktop main process; no actual user transcript or credential was used as test data.
- Refactoring scope: dedicated native reader/files/transcript/worker modules, focused frontend list/viewer/polling/state modules, and a tested terminal-connection focus guard. Transcript contents are ephemeral UI data; operational logging records only bounded session/engine/operation/count metadata.

## 2026-12-02 — Folded-pane launchers and new-chat defaults

- Final frontend typecheck and changed-area lint pass. `make build` reaches its completion marker after production compilation and healthy backend/frontend/webapp reconciliation; the surrounding exec session reports 143 during lifecycle handoff.

- Folded CLI panes use 28px controls without full-height background rails; both folded panes expose spaced icon-and-label launchers. Five browser regressions pass, including exact collapsed geometry, keyboard activation, draft retention and floating-pane layout. Browser screenshots were inspected.
- New chats inherit the active/restored engine. A mismatched outgoing chat/session cannot replace the remembered choice. Codex/Claude creation initializes both auxiliary panes open; disclosure is now session-scoped with legacy project-preference fallback, preserving existing chats.
- The creation/default concern was extracted from the oversized workspace controller into the named chat/creation domain. Tests cover both CLI engines, manual transport failure, restored engines, ownership races and per-session pane restoration: 29 focused tests pass; six creation tests were repeated after replacing the incomplete test fixture with the canonical chat factory.

## 2026-12-02 — Native CLI interaction, account sharing and floating panes

- Frontend coverage completed in two batches: 396 files / 1,557 passing tests. The long invocation was interrupted with exit 143 near its end; its one lazy-library timing failure passes unchanged with all 31 AgentWorkspace tests in the final 19-file / 65-test batch. No assertion or timeout was relaxed.
- Desktop full suite: 1,118 passing tests. Frontend production typecheck/build and changed-area lint pass. Final `make build` completes successfully and reconciles healthy backend/frontend/webapp services while preserving durable state.
- Four Playwright regressions pass: native Codex/Claude questions and replies, independent pane disclosure and persisted resize, non-overlapping context actions, and compact floating-pane geometry. A browser screenshot was inspected at 1470×900.
- Twelve composer/terminal component regressions pass after the final floating-surface adjustment; frontend typecheck and lint over all changed TS/TSX files pass.
- Desktop account-session export/import: seven synthetic-data security tests pass, covering both engines, encryption, tamper/wrong-password rejection, private file permissions, new-profile import, source preservation and trusted IPC. UI import/export tests pass. No real account credentials were exported during verification.
- Shared consumption polling, quota-window classification, context compaction, native metadata titles and file-preserving submission have focused regression coverage. Existing source/layout assertions remain enforced.
- Temporary account delegation is not implemented: an offline credential copy cannot enforce token/deadline limits. ADR-0102 records the pending owner-availability decision. New native IPC operations require a Desktop restart; existing Codex processes acquire the native identity title setting on their next launch/resume.
- The refactoring pass is scoped to CLI interaction, usage, sharing and pane layout: dedicated domain modules, bounded files, narrow entry points and no duplicate pane headers. Reusable TerminalWorkspace retains its existing styling outside the CLI caller, as documented in UI_UX.
- Full-repository frontend lint retains three unrelated baseline errors in DrawioPreview.test.tsx and drawioModel.ts. The preceding backend normal tests/vet passed; unchanged persistent-PTY race timing failures remain recorded below.

## 2026-12-02 — Composer history and native CLI continuation

- Composer navigation, attachment recovery, draft restoration and asynchronous races: 16 new passing tests under `components/chat/composer/history`.
- CLI submissions persist attachment bytes before native paste; failed persistence sends no partial prompt. Native Codex transfer and IPC trust: 20 passing Desktop tests.
- The native SQLite adapter runs outside the Desktop event loop and preserves unrelated conversations and account authentication. Backend-only transfer explicitly rejects paginated Codex history.
- Focused backend CLI/session/retirement tests pass. The complete normal Go suite passed with `umask 022`; the race run still hits three persistent-PTY timing failures in unchanged sandbox tests.
- Work in progress for CLI question controls, horizontal auxiliary-terminal layout and native titles is excluded from the consolidation commit.

## 2026-12-02 — CLI account continuity and Orchestrator retirement

Current contract: ADR-0100 and ADR-0101. Only Editor and Agent remain.
The historical Orchestrator checks below describe removed behavior and are no
longer applicable gates; they remain here only as a chronological record.

- Native CLI history transfer and return: `go test ./internal/clisession`.
- Retired browser jobs cannot enqueue or claim: `go test ./internal/session -run TestRetiredWorkspaceCannotEnqueueOrClaim`.
- Retired planning/execution routes are absent: `go test ./internal/transport/httpapi/workspacemodes`.
- Account switching, exact resume and concurrency: frontend tests under `src/app/workspace/cli` and `src/lib/engine/runtime/cliContinuation.test.ts`.
- Editor/Agent browser switching: `playwright test e2e/workbench/modes.spec.ts`.
- Desktop composition and full Node suite; independent frontend/webapp typechecks and builds.

The full Desktop suite passed 1,095 tests; webapp passed 13 tests. Three lint
errors in unchanged Drawio files also reproduce from HEAD. The broader visual
matrix encounters a footer intercepting its terminal-tab click; the new
workspace-mode E2E passes without forced interactions. Full backend verification
uses the test suite's expected `umask 022` so executable-mode fixtures are not
created as 0700 by this environment's inherited 0077 mask.

## 2026-09-29 — Orchestrator SoT, affinity and cross-regression consolidation

- Backend integrated contract: `cd services/backend && go test ./internal/app -run 'Test(OrchestratorExecutionContractSurvivesRestartRetryReclaimAndArchive|OrchestratorManualRegressionIsBlockedAfterDoing|OrchestratorRetryAttemptReusesTheTaskConversation|ReclaimedWorkerStartsInTheDefinitiveConversation|OrchestratorTaskDetail)'`. It covers service reconstruction over the same durable stores, immutable conversation reuse across retry/reclaim, the post-DOING manual barrier, historical archive and Engine lease release.
- Durable-store restart evidence remains covered by `cd services/backend && go test ./internal/orchestrator -run 'Test(MemoryStoreFirstDoingAtSurvivesRoundTripAndReconstruction|PostgresStoreFirstDoingAtSurvivesReopen|TaskConversationAffinitySurvivesLifecycleAndMemoryReconstruction|PostgresTaskConversationAffinitySurvivesReopen)'`; `first_doing_at` and conversation affinity are store state, not Worker checkpoint state.
- Desktop ownership: `cd services/desktop && node --test chat-agent-orchestrator-execution.test.mjs`; the round driver must reuse the pinned Worker transport and contains no `WebContentsView`, `BrowserWindow` or ChatGPT-view constructor.
- Schema gates: `jq -e . schemas/chat-agent-task.schema.json schemas/orchestrator-task.schema.json schemas/orchestrator-task-detail.schema.json`; `ORCHESTRATOR_EXECUTE` is explicit and task detail references the strict task contract.
- Visual/scope regression remains the existing focused suite: `cd services/frontend && npm test -- --run src/components/orchestrator/OrchestratorWorkspace.test.tsx src/components/orchestrator/OrchestratorTasks.test.tsx src/components/orchestrator/OrchestratorKanban.test.tsx src/components/orchestrator/OrchestratorTaskActions.test.tsx src/components/orchestrator/OrchestratorTypography.test.tsx`. No production frontend/CSS is changed here, so Kanban, typography, menu, `@task` and pagination stay on their prior contract.
- Mutation authority remains unchanged: Orchestrator Workers may overlap in remote work, but every Agent Session still uses Protected and the canonical per-project execution/integration queue; no alternate host mutation path or second project mutation slot is introduced. Finish with `make file-size-check` and `git diff --check`; the new backend regression and new task schema remain below 200 lines.

## 2026-09-28 — Orchestrator terminal-flow and visual regression closure

- Frontend focused: `cd services/frontend && npm test -- --run src/components/orchestrator/OrchestratorWorkspace.test.tsx src/components/orchestrator/OrchestratorTasks.test.tsx src/components/orchestrator/OrchestratorKanban.test.tsx src/components/orchestrator/OrchestratorTaskActions.test.tsx src/components/orchestrator/OrchestratorTypography.test.tsx`.
- Browser regression (CI/browser-capable): `cd services/frontend && npm run e2e -- e2e/orchestrator.spec.ts`; the spec runs at 640 px with reduced motion, keeps all eight columns on one horizontal track, exercises edge navigation and drag/drop, paginates COMPLETE and ARCHIVED, keeps both terminal histories visible, opens a new conversation from COMPLETE with the canonical `@{[task]...}` draft, and attaches the tracked before-image plus the current screenshot. This retry intentionally does not execute Playwright in Protected because its offline sandbox has no browser binary; Vitest/Go plus typecheck/lint/build are the executable validation gates here.
- Backend focused: `cd services/backend && go test ./internal/app -run 'TestOrchestrator(AcceptanceTerminalLifecycleAndPagination|CompletionIsTerminalAcrossArchive|OverviewExposesTaskCountsForTerminalHistory|TransitionCapabilities)' && go test ./internal/transport/httpapi -run 'TestOrchestrator'`.
- Required broad gates: `cd services/backend && gofmt -l . && go vet ./... && go test ./... && go test -race ./...`; `cd services/frontend && npm run typecheck && npm run lint && npm test -- --run && npm run build`; then `make file-size-check` and `git diff --check`.
- Accessibility evidence covers named regions and controls, keyboard focus/menu dismissal, semantic menu/region roles, reduced-motion horizontal navigation, and keyboard-reachable cards/columns. The E2E verifies COMPLETE shares the same y-band as the active columns and records the current screenshot beside `docs/orchestrator-test/kanban-before.png`; no new visual fixture is committed.
- Scope remains Orchestrator-only: no production styling outside that surface is changed by this validation task.

## 2026-09-20 — `keep continue` is a one-shot wake-up

- `node --check services/desktop/main.mjs`
- `cd services/desktop && node --test chatgpt-recovery.test.mjs main-regression.test.mjs`
- `cd services/backend && go test ./internal/planner`
- `git diff --check`
- Regression contract: a validated exact response ZIP quiesces recovery before frontend/backend acknowledgement, aborts prepared transport, cancels durable recovery lineage, and no second automatic `keep continue` can be submitted.

## Unreleased Git/Plan visual ergonomics and manual patch fallback

- `GitDrawer.test.tsx` verifies history branch selection through the new multi-select while keeping selected/all history fetch semantics.
- `Inspector.test.tsx` verifies patch plans expose per-file diff rows plus **Descarregar patches** and **Copiar lote de comandos**, without rendering the raw `diff --git` payload as the normal Plan UI.
- Static gates: `git diff --check`, targeted contract searches for the new controls/styles, then the normal frontend typecheck/test suite in the hydrated Wharnex execution environment.
- Manual UX check: verify the branch popup is opaque in light/dark themes, the version badge remains legible, branch actions align, Chat files preserve card/table navigation, the Plan diff opens Monaco before/after, and the fallback buttons persist patches under project-root `patches/` and copy a check-before-apply batch.

## Unreleased Git shell and conflict-intent validation

- `WorkspaceShell.test.tsx` verifies the shell's former instance/version slot renders the active project branch plus project version and keeps that Git control before the workspace mode selector.
- `service_git_conflict_test.go` verifies a Git-origin conflict capsule carries bounded LOCAL/INCOMING side diffs and links a commit `Request-Id` to the original durable user prompt when that provenance exists.
- `schemas/conflict-capsule.schema.json` keeps all richer Git intent fields optional under `harness.conflict/v1`; existing capsules remain valid and no migration or protocol-version bump is required.
- Required hydrated gates: focused backend Git-conflict tests, frontend `WorkspaceShell`/`GitDrawer` tests, frontend typecheck, and repository diff/patch checks.

## v1.2.46.4 ChatGPT single-file real-filename transport restored

- Root cause: commit `0865378` ("fix: preserve ChatGPT request bundle filename") had already fixed this exact bug — clipboard `text/uri-list` paste losing the canonical filename — by switching to `selectChatGPTUploadFile` (CDP `DOM.setFileInputFiles` on ChatGPT's own `input#upload-files`). A later self-evolution transaction (`txn-20260907T121045-...`, plan `plan_req_20260907T111505_single_bundle_filename`) failed to activate its rebuilt containers and rolled back; its rollback restores working-tree files by raw copy from its own captured backup, bypassing git, so it silently reverted `services/desktop/main.mjs`/`chatgpt-upload.mjs`/`SoT/AUTOMATION_BUNDLE.md` back to the pre-fix clipboard-paste code — while git HEAD still showed the fix as merged (`f09a9c7`). The working tree and HEAD diverged with no error surfaced anywhere.
- Fix: restored `selectChatGPTUploadFile` in `chatgpt-upload.mjs` and its use in `pasteChatGPTFile` (`main.mjs`) verbatim from `0865378`, plus its two unit tests (`chatgpt-upload.test.mjs`) and the regression test asserting no `clipboard.write`/`wc.paste()` in the upload path (`main-regression.test.mjs`). Restored the corresponding `SoT/AUTOMATION_BUNDLE.md` sentence forbidding clipboard-based file paste for the planner request transport.
- Separate but related bug fixed in the same change: `queueChatGPTComment`'s attachments were pasted as one raw file per attachment (`materializeCommentAttachments` + a `pasteChatGPTFile` loop) instead of being bundled into one ZIP like the main request archive. Added `writeCommentAttachmentArchive`/`commentAttachmentArchiveFilename` (`chat-input-archive.mjs`) and changed the comment-flush path to build and paste exactly one archive. New tests: `chat-input-archive.test.mjs` (archive contents, empty-attachment rejection) and a `main-regression.test.mjs` case asserting the flush loop is gone and `pasteChatGPTFile` is called exactly once. `SoT/AUTOMATION_BUNDLE.md` documents the single-archive rule for comment attachments alongside the main-request rule.
- Both bugs shared one underlying cause (`pasteChatGPTFile` being called incorrectly) and one fix path (every caller now goes through the restored single-file, real-filename upload), so they were fixed together per the user's request.
- Gates run in the real workspace: `node --check main.mjs`, `node --check chatgpt-upload.mjs`, `npm run check` (134/134 desktop tests) all pass.

## v1.2.46.3 knowledge document sent on every request, reframed as operational

- `TestSubmitMessageIncludesKnowledgeSourceOnEveryRequest` replaces the old first-request-only test: the second request in the same chat now still carries `PROJECT KNOWLEDGE`.
- `TestExecutionFailureRepairRequestIncludesProjectKnowledge` covers the actual gap: an automatic repair round previously built its planner request with no `KnowledgeSource` at all, in any chat position. Same fix applied to workflow-continuation (`service_workflow.go`) and both conflict-resolution rounds (`service_changeset.go`, `service_gitintegration.go`), which had the identical gap.
- `internal/planner/prompt.go`: the `PROJECT KNOWLEDGE` prompt section and the `knowledge_review` round's `knowledge.md` authoring instructions now both direct the planner toward procedural/operational lessons (what made a change fail to apply/need repair/hit conflict, and how to avoid that) and explicitly away from restating normative rules already supplied via `AGENTS.md`/`SoT`/ADR context.
- ADR-0028 amended with a dated section explaining the delivery-scope and content-priority change; `SoT/AI_PROTOCOL.md`'s normative `knowledge_review` bullets updated to match; `CHANGELOG.md` records the user-facing change.
- Gates run in the real workspace: `gofmt -l`, `go vet ./...`, `go test ./...`, `go test -race ./...` all pass.

## v1.2.46.2 self-evolution orphaned-lock recovery

- `TestPrepareReclaimsAFailClosedLockWhoseTransactionDirectoryIsGone` reproduces the observed production deadlock: `active.lock` held from a different runtime instance, `status` fail-closed at `rollback_failed`, and its `transaction=` directory already absent from disk. `Prepare` now reclaims the lock and returns a new transaction instead of `ErrBusy`, and writes an audit line to `self-evolution.log` naming the discarded transaction/phase.
- `TestPrepareKeepsFailClosedLockWhenTransactionDirectoryStillExists` proves the existing fail-closed guarantee is unchanged when the referenced transaction directory is genuinely still on disk: `Prepare` still returns `ErrBusy`, unresolved until a human inspects the retained rollback baseline.
- ADR-0016 step 13 and its Consequences section document the narrow reclaim rule; `CHANGELOG.md` records the user-facing fix.
- Gates run in the real workspace: `gofmt -l`, `go vet ./...`, `go test ./...`, `go test -race ./...` all pass.

## v1.2.46.1 legacy integration-race classifier hotfix

- Regression extends `TestLegacyFailureKindRecognizesPersistedPingPongCauses` across both legacy persistence surfaces: `LastRepairError` and `LastExecution.Error`.
- The classifier lowercases both the persisted detail and the `ErrHostIntegrationRace` sentinel before matching, so the mixed-case `ChangeSet` token cannot silently disable `host_integration_race` recovery after reload.
- Patch-construction environment: `gofmt` and `git diff --check` pass. The focused Go test cannot start here because the supplied source export omits `github.com/jackc/pgx/v5` from the module cache and outbound access to `proxy.golang.org` is blocked; the operator batch runs the canonical backend/frontend gates in the hydrated workspace.

## v1.2.46 concurrency recovery + fixed chat header

- `service_recovery_hardening_test.go` covers verification-only pending-plan filtering, local failure classification (`self_evolution_transaction_busy`, `stale_host_baseline`, `host_integration_race`, `execution_context_canceled`), planner reason-code classification and ChangeSet race restaging and stale-candidate revalidation where a verification failure is unchanged from the current host baseline, plus canceled exit -1 propagation so renderer/request cancellation cannot fabricate a source repair.
- `requestDispatch.test.ts` verifies persisted request ids block automatic re-dispatch after a renderer reload; repair/conflict/workflow notices now carry durable request iteration metadata.
- `AgentWorkspace.test.tsx` verifies **Exportar chat** is rendered in the chat header rather than the Agent activity rail; `styles.test.ts` verifies that header remains sticky while `.chat-stream` owns scrolling.
- The apply path aborts and releases a prepared self-evolution transaction on pre-mutation ChangeSet race/restage failure, never rolling back an external writer's host state.

## v1.2.45 chat audit export

- `services/backend/internal/app/chat_export_test.go` verifies that the audit ZIP preserves the exact original bytes for main request/response and correction request/response bundles, exports execution and approval events, and correlates ChatGPT transcript responses to their request ids.
- `services/frontend/src/components/AgentWorkspace.test.tsx` verifies the Agent activity rail exposes the **Exportar chat** action and dispatches the export callback.
- The HTTP export endpoint is bounded to a 32 MiB JSON description, writes the potentially large ZIP through a temporary file instead of buffering the whole archive in the HTTP handler, and fails the export when a persisted artifact listed by the session cannot be read.
- In this source-only validation environment the Go gate cannot start because `github.com/jackc/pgx/v5` is absent from the module cache and outbound access to `proxy.golang.org` is blocked. The operator apply batch therefore runs the canonical backend/frontend gates after `git apply --check` in the real workspace.

## v1.2.43.2.5 retained-patches export rebase regression

- Reproduced from the operator run: v1.2.43.2.4 fails at `git apply --check` on `scripts/export.sh:21`, so none of that patch is applied and the checkout remains on the working v1.2.43.2.3 exporter.
- The replacement patch is generated directly against the 2026-09-05 18:59 exported checkout and removes only the stale `patches/*` exclusion while preserving the clean-export SIGPIPE fixes and forbidden runtime/generated filters.
- `make export` must retain repository `patches/*.patch`, continue excluding runtime/generated payloads, and print path/size/entries/patch-count/SHA-256 metadata.
- `make export-check` must verify all top-level repository `.patch` files are present in the archive and must still reject `.harness`, `.idea`, `.orig/.rej`, `kernl-context-*`, `wharness-input-*` and `wharness-bundle-*` entries.

## v1.2.43.2.3 clean export patches exclusion regression

- Reproduced from the operator run after v1.2.43.2.2: application/frontend/Desktop gates pass, `make export` produces an archive, then `export-check` rejects it because `patches/` is still present.
- Root cause: `scripts/export.sh` documented `patches/` as excluded but its `zip -x` pattern list omitted both `patches/` and `patches/*`.
- The exporter now excludes the whole historical patch tree and performs the forbidden-entry scan itself before publishing the archive, with bounded offending-path diagnostics.
- Required regressions: `make export` must produce no `^patches/`, `.harness`, `.idea`, `.orig/.rej`, `kernl-context-*`, `wharness-input-*` or `wharness-bundle-*` entries; `make export-check` must pass; final export must retain path/size/entries/SHA-256 logging.

## v1.2.43.2.2 project explorer async regression

- `AgentWorkspace` project-explorer coverage waits for the `README.md` file button returned by the mocked asynchronous `api.listFiles()` call before clicking it.
- This removes the false race where the test used the refresh button as a readiness signal even though that control is rendered before file loading completes.
- `make export` / `export-check` behavior is unchanged from v1.2.43.2.1.

## v1.2.43.2.1 clean export SIGPIPE hotfix regression

- Reproduced from the operator run: all backend/frontend/Desktop gates passed, then `make export` terminated with status 141 before printing export metadata.
- Root cause: `unzip -l | awk | sort -nr | head -15` runs under `set -o pipefail`; `head` closes early after 15 lines and the upstream `sort` receives `SIGPIPE`, making the otherwise successful exporter fail with 141.
- The inventory now uses an EOF-consuming final `awk` instead of `head`; `export-check` likewise replaces early-exit `grep -q` consumers so `unzip` cannot be spuriously SIGPIPE'd.
- `make export` — PASS on the patched post-v1.2.43.2 tree: 788K / 805984 bytes, 401 entries, archive integrity valid, size/entry/SHA-256 metadata printed.
- `make export-check` — PASS, including forbidden-entry policy and invalid destination-path regression.

## v1.2.43.2 embedded ChatGPT auth + clean export regression

- Reproduced from the supplied 2026-09-05 18:10 export: `EXPORTS.md` records `ERR_ABORTED (-3)` while loading `https://chatgpt.com/auth/login`, an automatic managed-browser start, another aborted embedded load, and external-auth cancellation. This explains why the native view was hidden while the local pane remained on “A carregar ChatGPT…”.
- Same-origin `/auth/*` redirects now stay embedded, newly-created views default to Embedded mode, and explicit renderer loads use one per-view serialization helper that treats redirect `ERR_ABORTED` as benign while preserving other failures.
- Frontend regression verifies an unauthenticated `/auth/login` state becomes an actionable login notice; Desktop static regression verifies the embedded auth boundary and serialized load path.
- Repository export now excludes `patches/`, nested `.harness`, `.idea`, `.orig/.rej`, and generated Wharness transport/context payloads; `EXPORT_INDEX.md` records inventory/policy and `make export` prints size, entries and SHA-256.
- Required gates: Desktop checks, frontend checks, `make export-check`, full `make check`, build/start/status, then final `make export`.

## v1.2.43 persistent Compose stack / tunnel daemon validation

- Rebased against the supplied post-hotfix export where v1.2.42.5.1 already exists; the distribution therefore does not recreate `SourceProbe`, its regression, or `trycloudflare_archive.go`.
- Go tunnel-daemon client regression verifies decoded provider/publication responses are returned after the authenticated HTTP request and backend shutdown does not send a daemon stop request.
- Backend retains the local tunnel-manager fallback when no daemon URL is configured, while Compose configures the private `http://tunnel:8090` daemon API.
- Lifecycle static gates require `make build-stage` for self-evolution, `--no-recreate database tunnel`, independent backend/frontend rollout, Desktop-only `make stop`, and the one-time PostgreSQL 17 physical migration guard.
- Stack self-evolution regression verifies restart scheduling uses a detached Docker supervisor container; lifecycle checks also require the backend image to carry Make/Go/Node/npm/Docker Compose tooling and require image-level backend/frontend rollback in `stack.sh`.
- Stack migration reuses the existing `.harness/state/postgres.env`, accepts physical PGDATA copy only for PostgreSQL major 17, stops only the checkout-owned legacy database container, and refuses incompatible versions.
- `sh -n` must pass for stack/start/stop/status/orphan/lifecycle scripts; `node --check services/desktop/dev.mjs` must pass.
- `docker compose config`, image builds and actual first-run migration/start remain host gates when a Docker daemon/provider-image network are unavailable in the patch-construction environment.
- Full `make check`, `make build`, `make start`, `make status`, then `make export` remain mandatory in the operator batch.

## v1.2.42.5.1 live-context completeness hotfix validation

- Failure reproduced from the supplied post-apply export: `make check` stopped at `internal/app/service_remote_channel.go` because `contextbundle.SourceProbe` was referenced but its source file was absent.
- Distribution audit against the original v1.2.42.5 change found exactly three omitted new files: `internal/contextbundle/probe.go`, `internal/contextbundle/probe_test.go`, and `internal/remoteinput/trycloudflare_archive.go`.
- The hotfix restores only those missing implementations/tests plus this validation record; no fast-path semantics are changed.
- Required local batch runs focused backend tests, the full `make check`, build/start/status, then finishes with `make export`.

## v1.2.42.5 live-context fast-path validation

- Root cause confirmed in the supplied 2026-09-05 export: the global transport default was still both-on, so Desktop published the live channel and then built/uploaded a ~1.74 MiB request ZIP; the exported desktop log records `attachments=1 ... bytes=1740486`.
- The TryCloudflare provider previously skipped `StartSession` for ephemeral Quick Tunnels, placing tunnel process startup plus public readiness inside the first `PublishChannel` call and therefore inside the visible remote-preparation state.
- Initial live publication previously opened the authoritative context ZIP, decompressed every context entry, wrote one temporary file per content hash, then the provider copied every temporary file again into its private channel directory. Context routes are now snapshot-backed and materialize no per-file copy before the consumer requests one.
- The active-channel 2-second monitor previously called the full context builder unconditionally. It now uses a filesystem-metadata dirty probe and performs a full authoritative rebuild only on detected change or after the bounded 30-second verification interval.
- Local benchmark against the supplied Wharness tree: context snapshot generation fell from 178–184 ms (Deflate, 416 files) to 64–101 ms (Store, 419 files including this patch's new sources). This benchmark isolates snapshot generation; tunnel-start latency is additionally removed from request preparation by session prewarm.
- `GOPROXY=off go test ./internal/contextbundle` — PASS.
- With local compile-only stubs for the two unavailable external modules (`go-qrcode` and the blank-imported pgx stdlib), `go test ./internal/remoteinput ./internal/app ./internal/contextbundle`, `go test -race` for the same packages, and `go vet` for the same packages — PASS. These stubs were used only in a disposable validation copy and are not part of the patch.
- `services/desktop: npm run check` — PASS, 105/105.
- Full backend/frontend gates remain in the application batch and must run on the user's hydrated Wharness checkout before restart.

## v1.2.42.4 Protected host-apply correction-context hotfix validation

- Regression target: `TestFailedCumulativeHostApplyRollsBackPatchesFromThatAttempt` now reaches the intended retained-error assertion when a touched host file diverges before Apply.
- Expected invariant: the stale baseline still blocks before host mutation; the first file remains unchanged and the externally modified file remains untouched.
- Expected correction context: the pending Protected candidate remains queued and `LastRepairError` contains `host apply failed`, so the following planner request includes both `HOST-PENDING PROTECTED CANDIDATE` and `LAST HOST APPLY ERROR`.
- Expected audit behavior: the pre-mutation stale-baseline path emits `host.apply_failed` with `rolled_back_patch_count=0`.
- Full backend `go test` could not be executed in the patch-construction container because the supplied export did not include the `github.com/jackc/pgx/v5` module cache and outbound module download is unavailable there; the application batch below retains `make check` as the authoritative local gate.

# V1 Validation Record

Validated in the build environment on 2026-09-02.

## Passed

- `gofmt` on backend source.
- `go test ./...`.
- `go test -race ./...`.
- `go vet ./...`.
- `go build ./cmd/harness` (binary removed from release tree afterward).
- OpenAI adapter contract test with `httptest` for `/files` + `/responses`.
- Context secret filtering tests.
- Protocol/path traversal tests.
- Policy dangerous-command tests.
- Sandbox/host separation integration test.
- HTTP smoke flow: create session -> manual prompt -> submit plan -> sandbox execute -> verify host unchanged -> explicit apply -> host changed.
- JSON schema files parse successfully.
- `compose.yml` parses as YAML.
- shell scripts pass `sh -n`.
- React/TypeScript source passed a compiler syntax/type-shape scan using the available global TypeScript compiler and temporary external-module stubs.

## Not executable in this build environment

- Full `npm install`, ESLint, Vitest, Playwright, and Vite production build: package registry/network access was unavailable and dependencies were not preinstalled.
- Docker runner build/execution: Docker CLI/daemon was unavailable in the build environment.
- Live OpenAI API request: no user API key was used. The HTTP adapter is covered by a local contract test instead.

These limitations are environmental, not silently treated as passing gates.
## v1.2.5 focused validation

- Project Git bootstrap initializes `.git` when a selected project root has no repository and is idempotent afterward.
- A project nested inside a parent repository receives its own repository boundary.
- Sandbox copies initialize a fresh Git baseline without copying host `.git`.
- `git diff --check` succeeds inside the sandbox after a tracked change.
- Manual ChatGPT output using `schema`, wrapped verification commands, missing conservative command defaults, and the safe `*** Add File` dialect normalizes into strict `harness.execution/v1`.
- End-to-end test: manual ChatGPT-like JSON -> normalize -> policy -> sandbox patch -> `git diff --check` -> host remains unchanged -> explicit host apply.
- `go test ./...`, `go test -race ./...`, `go vet ./...`, and backend build pass after the change.


## v1.2.6 multi-chat validation

Validated after adding per-workspace multi-chat and ChatGPT conversation affinity:

- `go test ./...` — PASS.
- `go vet ./...` — PASS.
- Electron syntax checks (`main.mjs`, `preload.cjs`, `security.mjs`) — PASS.
- `node --test services/desktop/security.test.mjs` — PASS, 10/10 including trusted-only ChatGPT navigation.
- TypeScript 5.8.3 source scan with temporary external React/Vite type stubs — PASS. This checks the changed frontend source when registry dependencies are unavailable in the validation environment.
- Standalone persistence smoke — PASS: two Harness chats retain separate session metadata, transcripts, and ChatGPT URLs; ChatGPT URL canonicalization strips query/fragment data and rejects untrusted origins.

A full `npm ci`/Vitest/Vite run could not be completed in this environment because the package registry dependency cache was incomplete and the network install did not complete. The patch introduces no new npm dependency.

## v1.2.7 manual JSON transport validation

- `go test ./...` — PASS.
- `go test -race ./...` — PASS.
- `go vet ./...` — PASS.
- Backend build — PASS.
- Regression: invalid JSON caused by CSS `content: "";` inside a unified-diff patch is repaired without changing the patch content, then passes strict v1 validation — PASS.
- Regression: fenced `json` manual output is accepted — PASS.
- Regression: malformed JSON outside a recognized patch string is not repaired and returns an actionable syntax error — PASS.
- No policy, path, command, or protocol validation is bypassed by the repair step.


## v1.2.8 — Per-project execution modes + resilient patch apply

Validated for this update:

- `go test ./...` — PASS
- `go test -race ./...` — PASS
- `go vet ./...` — PASS
- `go build ./cmd/harness` — PASS
- new backend tests verify default Protected mode, per-session mode switching, mandatory confirmation for Unprotected execution, direct host mutation, and absence of a second Apply step;
- new sandbox tests verify `git apply --recount` fallback for malformed hunk counts and useful Git stderr diagnostics when a patch genuinely does not match;
- `npm run typecheck` in `services/frontend` — PASS;
- `npm run check` in `services/desktop` — PASS (10/10 security/runtime tests).

The frontend Vitest/Vite build suite was not re-run in this container because a fresh `npm install` did not complete within the available registry/network window; no new frontend dependency was added. TypeScript compilation succeeded against the available toolchain.


## v1.2.33 - Dedicated ChatGPT renderer per Harness chat

- Desktop regression coverage verifies one `WebContentsView` owner per Harness chat id, no renderer eviction/reassignment path, keyed DOM/input/navigation IPC, and explicit renderer release on permanent chat deletion.
- Frontend regression coverage verifies that state events tagged for another Harness chat are ignored by the active ChatGPT pane.
- `npm run check` in `services/desktop` — PASS, 67/67 tests.
- `npm run typecheck` in `services/frontend` — NOT EXECUTABLE in the supplied export because `node_modules` is absent; the compiler reports missing Vite/Playwright/Vitest type packages before project source checking. The bundle keeps the normal frontend typecheck and focused Vitest gates for Wharness Protected verification, where project dependencies are hydrated. No npm dependency is added by this change.

## v1.2.32 automatic-repair reconciliation

- The current host snapshot already contains the complete v1.2.32 auto-growing composer implementation, documentation, styles and focused regressions, so the failed repair patch must not replay those hunks.
- The preceding Protected execution established `git diff --check`, 14 focused `ChatPanel` tests and frontend lint as passing for this implementation.
- The preceding `npm run build` failure was environmental: Vite reached the Node heap ceiling near 1 GiB during transform and exited 134. The repaired Protected gate set therefore uses focused tests, lint and TypeScript typecheck, while the transactional self-evolution flow retains ownership of the real host build/restart.

## v1.2.38.1 — ChatGPT request re-hydration + definitive affinity

Focused validation for this update:

- `npm run check` in `services/desktop` — PASS, 85/85 Node/Electron transport regressions on the current v1.2.38 multi-window baseline.
- New recovery-state tests cover recoverable socket/internet failures, completion-without-bundle reload, silent/stalled reload-then-prompt behavior, bounded transport retries, narrow URL/error classification, and same-request prompt preservation.
- Desktop source regressions verify post-submit conversation binding waits for a stable loaded concrete `/c/...` URL and that expected-bundle polling wires transport/renderer faults into bounded reload/recovery actions.
- Frontend regression `App.affinity.test.ts` verifies definitive affinity candidates are consumed at application level and persisted/confirmed independently of ChatGPT Inspector visibility.
- `git diff --check` — PASS.
- The exported context intentionally excludes frontend `node_modules`, so frontend Vitest/typecheck/lint are retained as Protected verification commands in the execution plan rather than claimed as locally executed here.

## v1.2.39 - Unified Agent workspace validation

- The replacement patch is rebased against the exact host snapshot exported for request `req_20260904T195033_a85a5d52b30d585a`, preserving the concurrently landed multi-window and ChatGPT recovery work.
- Local bundle construction validates the unified diff with `git apply --check` against that exact snapshot and runs `git diff --check` on the generated target.
- The three AgentWorkspace regressions are retained and the ChatPanel auto-scroll feature-detects `scrollIntoView`, addressing the jsdom failure observed in the first repair.
- Focused Vitest, frontend typecheck and lint remain Protected verification gates in the delivery plan.
- No new npm dependency is introduced and no Wharness lifecycle command is part of the plan.

## v1.2.42.3 recovery liveness hotfix validation

- `npm run check` in `services/desktop` — PASS, 105/105 tests.
- Regression: an empty/fault-only recovery probe cannot manufacture `reason=silent` after the silence threshold — PASS.
- Regression: a live allowlisted ChatGPT conversation request suppresses heuristic silent recovery even when a DOM sample briefly reports idle — PASS.
- Regression: `net::ERR_FAILED` remains ignored for unrelated resources but is recoverable for the narrow ChatGPT conversation transport — PASS.
- Static regression: expected-bundle polling uses `faultOnly: true`, tracks per-view conversation request start/end, and passes `transportActive` into the full recovery snapshot — PASS.
## v1.2.43.1 stack session/ChatGPT restore regression

- `scripts/lifecycle-check.sh` requires a v2 PostgreSQL reconciliation fence with conflict-safe logical import.
- Desktop regression coverage forbids eager `CHATGPT_URL` navigation from `createChatGPTView` and requires `show` to tolerate the initial `about:blank` surface while the explicit conversation navigation starts.
- Apply/runtime validation must confirm old session ids remain loadable after `make build`/`make start` and the bound ChatGPT conversation is restored without an initial home-navigation race.
## v1.2.43 operational evidence and bounded terminal recovery

- Reproduced request `req_20260906T105134_885b02fdcfbd2563`: strict stale-base rejection previously escaped `SubmitExecutionBundle` and the subsequent failure endpoint stopped at `failed`; Auto now creates exactly one fresh immutable request and returns it for owning-chat dispatch.
- Reproduced request `req_20260906T110341_b798ad5aa120ecb3`: a valid bundle with retryable `pending_changeset_replay_conflict` previously remained terminal; Auto now records the outcome and prepares one fresh request without executing the failed plan.
- `go vet ./...`, `go test ./...`, `go test -race ./...` — PASS.
- Frontend typecheck, lint, 41 files / 166 tests and production build — PASS.
- Desktop syntax/security/regression suite, 121 tests — PASS.
- Full `make check`, including lifecycle and export isolation checks — PASS.
- `make build && make start` — PASS; backend/frontend images reconciled while PostgreSQL, MinIO and tunnel stayed durable.
- Runtime verification — PASS: coordinator, Electron, backend, frontend, PostgreSQL, MinIO and tunnel healthy; `harness_events` exists and receives records; canonical self-evolution evidence returns HTTP 200 and an ordinary project returns HTTP 403.

## Retained ChangeSet conflict routing and request lineage

- Reproduced the reported `chg_20260906T100741_03c072e89c8ce02a` failure mode with `TestRetainedChangeSetReplayConflictCreatesDedicatedConflictResolutionRequest`: before the fix the session entered generic repair with no `IntegrationConflict`; after the fix it enters `conflict_resolution_pending` with a focused capsule.
- `TestCancelPendingRequestReleasesConversationAndPreservesVerifiedCandidate` verifies cancellation clears the active transport/request while retaining an already verified Protected candidate.
- Frontend regressions verify WHX notification timestamps/request links/cancellation and Main Request grouping across standard, repair, evidence, and conflict iterations.
- `go vet ./...`, `go test ./...`, `go test -race ./...` — PASS.
- Frontend typecheck/lint, 41 files / 168 tests and production build — PASS.
- Desktop syntax/security/regression suite, 121 tests — PASS.
- `git diff --check` — PASS.
- `make build && make start` — PASS; the rebuilt backend is healthy and the frontend container serves the new `index-BOWRExdx.js` / `index-CNA52fZn.css` artifacts.
