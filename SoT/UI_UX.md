# UI/UX SoT

The operator-requested 2026-10-15 workbench redesign is defined in
`WORKBENCH_DESIGN.md`. Its information architecture and progressive presentation
supersede older visual arrangements only for the migrated surfaces, preserving
all functional and security contracts and the `TABS.md` resource exceptions.

Wharness is an engineering workspace, not a chatbot skin.

- two-column desktop workspace with chat on the left and execution intelligence on the right;
- information-dense but calm visual hierarchy;
- no decorative gradients/glow-heavy "AI" styling;
- keyboard-accessible controls, visible focus, semantic labels;
- execution state must be understandable without relying only on color;
- destructive and recovery actions are visually distinct and require explicit intent;
- mobile layout stacks panels without hiding execution state.
- left and right workspace drawers MAY stay open simultaneously; when both are open in Agent mode, the central Chat/Inspector split collapses to one surface and Chat becomes a peer tab beside Ficheiros, Plano, Execução and Engine. Closing either drawer restores the normal split without unmounting or losing the chat/inspector state.
- the fixed chat header keeps context identity compact: hash and stable Harness chat ID are not rendered as text, while one icon-only, keyboard-accessible control copies both complete values. The same context cluster also carries the current chat/session state and the icon-only chat export action.

The Agent composer exposes provider reasoning depth as **Inteligência**, with `Instantâneo`, `Médio` and `Elevado`. This control is per chat and is distinct from **Esforço**, which remains the autonomous attempt budget. Changing Inteligência persists the session choice and affects the next and subsequent provider submissions; document translation remains fixed to Instantâneo.

Before accepting a new direct request in a Protected WHX chat or approving a
proposal for implementation, Desktop MUST read the current Git publication
state of the superproject and its initialized submodules. Uncommitted changes
prompt the operator to review and commit the edits, with the repository and
branch identified. Outgoing commits are informational and stay visible in the
Git workbench. They can appear as context in the warning, but outgoing commits
alone MUST NOT interrupt a request.
The check uses local remote-tracking refs and grants no Git mutation or network
authority. It runs on the send or approval gesture and has a 1.5-second
deadline. It reads Git status without expanding untracked directories and
reports incomplete measurements explicitly. Cancel retains the draft or
pending proposal. The operator MAY
explicitly continue through the warning, such as for a question or a local-only
change. Plan proposals and existing Apply recovery retain their own entry
points and Git safety checks.

**Contexto** and **Inteligência** use compact icon-and-value choices with accessible names and tooltips, avoiding duplicated visible labels. The Agent composer also exposes **Modelo do ChatGPT** for its owned chat. Its options MUST come from a fresh structural inspection of that chat's actual model control, initiated by the user's gesture; mounting the composer MUST NOT open a remote menu. Missing or ambiguous controls expose attention without fallback model names or stale selectable options. A selection becomes current only after the remote control confirms it. The model choice is unavailable during an active request, a prepared upload or manual transport, and changing chats discards pending UI results from the previous chat. The Desktop retains the confirmed per-chat preference and validates it before transport, independently of the required reasoning-effort validation.

## Appearance themes

- Wharness supports complete Light and Dark themes across bootstrap, workspace chrome, Agent, Editor, Monaco, terminal, settings, dialogs and observability surfaces. Theme selection is a local interface preference and MUST NOT alter project data.
- The default **System** preference follows the operating-system colour scheme; explicit Light/Dark choices persist across reloads, project frames and Desktop windows. A compact top-bar control provides immediate Light/Dark switching and project settings expose all three choices.
- Semantic execution and safety states retain distinct blue, green, amber and red palettes calibrated independently for each theme. Meaning MUST continue to be carried by labels, icons or shape as well as colour.
- Interface typography MUST honor the persisted UI scale consistently. Compact chrome may use smaller labels, but operational text in tool windows, tabs, status bars and badges must remain legible at the default 100% setting; Monaco and the interactive terminal follow the same scale with editor-oriented base sizes rather than fixed micro-fonts.
- The remote ChatGPT renderer owns its own appearance. Wharness MUST NOT inspect or mutate arbitrary remote DOM to force it to match the local theme.

## Workspace modes (v1.1)

The workspace has two first-class modes:

- **Editor**: dark IDE-style project Explorer, IDE-grade code editor, and a human-only Host terminal workbench. The Explorer provides create file/folder, rename, delete confirmation, path filtering/search, refresh, collapse, context actions and reveal-current-file. Creating/opening a terminal tab is the explicit Host action; normal UI has no Sandbox/Host selector or redundant persistent Host warning.
- **Agent**: harness chat, plan/policy inspector, execution logs, and ChatGPT/OpenAI provider panel.

Error notifications show a compact title, a two-line summary and inline action icons. The Desktop frontend defaults to production diagnostics. Building with `VITE_WHARNEX_DEVELOPMENT_MODE=true` enables a local **Copiar erro** action on error notifications with a message. The action copies only the bounded message after masking recognised credential patterns. The action is local to the clipboard and operates under the current project execution authority.

The active workspace, project path and per-project choices are remembered in browser local storage. The project list belongs to the backend (`adr/ADR-0108`): every window follows one live stream and MUST show a project entering or leaving without being reopened; local storage only paints the list before the first snapshot. **Remove from recents** applies to every window, deletes neither the folder nor its chats, and is undone by opening the project again. Chat transcripts are durably retained by the backend; browser local storage keeps only a small synchronous cache for instant switching and MUST NOT overwrite the longer durable transcript while hydration is pending. Opening or restoring a project deliberately starts on **Agent + Protected + Auto** as the operational default; the user may change execution/automation mode after the workspace is open. If the backend was restarted and the in-memory session disappeared, the frontend reopens the remembered project and creates a fresh session automatically with that safe startup profile.

The Agent **Execução** tab is an observability surface, not a stack of mini terminals. One logical command or patch owns one timeline item for its complete lifecycle: start, streamed stdout/stderr and completion are correlated by run id rather than rendered as separate rows. Stream output does not repeat visible `[stdout]` / `[stderr]` prefixes; stderr remains semantically identified in the DOM and is distinguished with a subtle row background so failures and warnings scan faster without adding textual noise. The `execution.started` event also appends one stable, deduplicated **Execução iniciada** notice to the owning Harness transcript, including whether the target is the Protected sandbox or explicitly selected host, so a long execution never appears to be stalled before output. Output details are collapsible, the newest five output-bearing items open by default when the tab is entered, and the surface follows the tail while active as new events arrive. Each item exposes its execution date/time and duration when known; an in-flight item uses a non-colour-only animated running affordance. Host Apply/revert/restore and self-evolution build phases are first-class execution events instead of silent side effects.

The project activity rail also exposes **Erros de execução** as the structured companion to the generic execution timeline. It aggregates `harness_execution_errors` across the chats known to the open project, shows total/open/resolved/type counts and a compact failure-kind distribution, and supports status/search filters. Selecting one occurrence reveals its request/plan/root correlation, normalized cause, failed-operation logs/exit code and, when present, the GPT solution that resolved the request chain. The surface is read-only: status transitions remain owned by the execution/recovery lifecycle rather than client-side toggles, and labels must carry open/resolved meaning independently of colour.

The Harness transcript keeps high-volume output readable by default. Long ChatGPT/Wharnex Markdown is shown as an initial preview with an explicit expand/collapse control and a translucent fade that still hints at hidden content; the full source remains available and copyable. A long transcript MUST retain only a bounded message DOM window, but its virtual spacers MUST preserve the geometry of the complete transcript: dragging, wheel-scrolling, keyboard scrolling and restoring a saved scroll position update the rendered window with the native scroll position, rather than requiring page-by-page loading at an artificial boundary. At transcript open, rich offscreen entries (Markdown parsing/sanitization, attachment cards and change summaries) MUST hydrate only when they enter a bounded prefetch region around the native viewport; opening a chat MUST first leave the scroll thread responsive instead of synchronously constructing every rich entry. Applied-change cards show only a small initial set of changed-file diffs, prioritizing normative `AGENTS.md` and `SoT/*.md` entries before ordinary files, with an explicit control to reveal the remainder. After a successful Revert, that same card exposes **Repor alteração** as the inverse action while the retained reverted batch remains the latest safely restorable change; a successful restore returns the card to its applied state. Consecutive WHX notices form one visual run: only the newest notice is visible initially, preceded by a centered ellipsis control that reveals or hides the older notices without discarding their actions or provenance.

Under `harness.knowledge/v2`, every planner response in a Main Request carries the cumulative summary and knowledge catalog, and Wharnex stages those artifacts without exposing them as terminal output. After the Main Request reaches its real terminal boundary — for a change, only after successful host Apply and any required self-evolution host build — Wharnex commits the staged per-record knowledge to the database and `.wharnex/knowledge/`, then shows the compact cumulative ChatGPT summary/knowledge/recommendations/next steps, and only then a Wharnex-owned application card shows the changed-file diffs and the important commands that actually ran on the host (including the self-evolution `make build-stage` when applicable). This presentation MUST NOT depend on the renderer callback that initiated Apply: a durable `host.applied` event and hydration of a session with `last_applied_changes` both idempotently project the persisted final summary and diff card into the owning chat, so background/manual API completion and renderer restart cannot leave only an execution-status row. No dedicated final `knowledge_review` round is created for v2. Persisted pre-v2 sessions that already have `pending_knowledge_review_request_id` continue to use the legacy review gate until that request is ingested. In self-evolution, `restart_pending` remains the truthful transactional state immediately after the host build, but restart-confirmation presentation waits for the applicable knowledge commit or legacy review; the summary and applied-change card are presented before the modal opens. That modal MUST include the same applied-change diff, with per-file selection for multi-file changes, before the restart actions. It MUST also lead with the planner's own short summary of what the bundle did (see `SoT/AI_PROTOCOL.md`), so the operator deciding whether to restart the runtime reads what changed instead of reconstructing it from the patch. A change recorded before that contract carries no summary and the block is simply absent.

The Agent left activity rail exposes a read-only **Conhecimento do projeto** explorer for the opened project. It loads the latest persisted incremental knowledge catalog through the current Harness session, shows per-record version/update provenance, indexes Markdown headings as browsable topics, supports local search and manual refresh, and presents an explicit empty state before the project has retained any knowledge records. The composer exposes a compact knowledge-sharing toggle: new chats start enabled, the user can disable sharing for that chat, and a newer project knowledge revision discovered from another chat or the shared project files automatically re-enables the next request so the chat cannot silently continue from stale knowledge.

Actionable attention MUST stay out of the fixed Agent command bar as standalone labelled callouts. Host-integration retries, approval/recovery actions and ChatGPT human-action pauses are represented by the compact global alert summary. A normal verified Protected execution MUST NOT expose an **Aplicar no host** approval action; host-integration retry controls may appear only as recovery for already-authorized work. Ordinary non-alert execution and Reject controls may remain compact command-bar icons.

An expanded terminal failure notice MUST also expose its applicable recovery directly beside the evidence. Repairable execution failures show **Corrigir com GPT**, opening an optional guidance field before a manual dispatch; a previously prepared automatic repair uses the same action as a resend fallback. When the planner explicitly declared the failure non-retryable, the notice and global attention item MUST say that new evidence is required, and their shared multi-line dialog MUST reject an empty submission before any API request. Classified infrastructure failures show their truthful dedicated action instead (for example **Permitir rede e repetir** for an offline Go module cache) and MUST NOT offer a GPT source repair that cannot resolve the local condition.

The Agent MUST expose a project-level **Centro de notificações** that aggregates actionable attention from every open Harness chat, not only the currently selected chat. Its bell is a project-level action in the top workspace chrome and remains available when the center is empty. In Desktop multi-project composition, the active embedded project sends only a bounded attention summary to the same-origin WorkspaceShell, and the shell routes the bell action back to that exact project. The center includes at least host-integration retry/recovery, policy approval/block, integration conflict, interrupted execution, host dependency/toolchain blocks, ChatGPT human-action pauses, clarification requests and self-evolution restart confirmation. A durable execution intent whose status is `running` belongs to an ordinary live execution and MUST NOT be presented as interrupted merely because another chat refreshed it; after backend restart, persisted live intents are normalized to `awaiting_decision` before becoming recovery alerts. Durable clarification/blocked turns remain in conversation history after a resolving transition, but the attention projection MUST expose them only while the session is still in the corresponding unresolved state; an `applied` or `reverted` session MUST NOT resurrect an obsolete operator prompt or remedy as current attention. Clicking the bell MUST first open the bounded non-modal alert preview for the active project, showing the most relevant active alerts and their explicit actions without changing workspace mode. The preview then exposes **Abrir centro de alertas** to enter Agent and open the full notification drawer; selecting an alert may likewise navigate to its owning chat and relevant inspector surface, but navigation MUST NOT execute the alert action implicitly. Inactive chat sessions are refreshed on a bounded cadence, severity is conveyed by icon/label as well as colour, and the preview follows the shared header-popover dismissal rule for outside pointer presses and Escape.

The fixed **Ficheiros**, **Plano**, **Execução** and **Engine** surface icons belong at the far-right edge of the Agent chat switcher, after the scrollable conversation tabs; in `singlePane`, **Chat** joins the same fixed surface group. When the currently open chat owns an alert targeted at one of those surfaces, that icon MUST receive a persistent visual highlight or pulse (with reduced-motion fallback) using the alert severity; alerts from other chats MUST NOT pulse the current chat's surface icons. While a command is actively running for the current chat and **Execução** is not selected, the **Execução** icon MUST also pulse as a non-alert activity cue; selecting that surface suppresses the pulse while it is open, and command completion removes it. Conversations that do not fit in the scrollable region MUST remain reachable through a fixed overflow menu that preserves open, save/archive and the same drag-and-drop ordering model as visible tabs. Reduced-motion users receive a persistent highlight instead of animation.


## Chat engine presentation

The composer exposes one engine selector with `whx`, `Manual`, `Codex` and
`Claude Code` (`adr/ADR-0100`). For `whx` and `Manual` the chat keeps its
transcript and planner controls. For a CLI engine the chat body is the engine's
interactive terminal, the composer is docked directly below it (never covering its output) and forwards the typed prompt
to the CLI (Enter sends; Shift+Enter inserts a line), and the toolbar shows the
CLI permission level and the account selector, whose "add account" action is an
inline themed field, never a native dialog. The engine selector is an icon menu (one glyph per engine). The toolbar also holds the per-engine update setting (manual or automatic) and, for manual, an "Atualizar CLI" action with inline confirmation. Changing the engine of a chat with history first offers "Transferir contexto" or "Só mudar". "Transferir contexto" carries a summary of the problem plus the chat record and, from a CLI, that CLI's own replies and tool output (`adr/ADR-0100`). For a CLI engine the terminal fills the Agent area above the docked composer. The composer toolbar of a CLI chat also shows the native prompt-cache indicator: Claude Code gets an estimated countdown only with recorded TTL evidence ("frio" after estimated expiry); Codex shows the last request’s cache reuse only after the native session is identified, without an expiry claim. Missing data and zero reuse have distinct states. The CLIs manage caching without Wharnex keepalive prompts or settings overrides. The toolbar also shows the context-window usage, and a Pausar/Retomar control; when the CLI stops on a usage limit a banner offers "Retomar agora" or "Retomar automaticamente" (`adr/ADR-0100`). For a CLI engine the composer accepts pasted or attached files and pasted text; text past the large-paste threshold becomes an attachment. Attachments are stored under the project's `.harness/cli-attachments/<chat>/` (a runtime directory, never tracked) and the CLI receives their absolute paths with the prompt (`adr/ADR-0100`). The attachment preview window offers "Copiar imagem" and "Copiar ficheiro" to put the attachment on the system clipboard (`adr/ADR-0100`). CLI agents use terminal-framed icons, distinct from Wharnex's own agents. The composer toolbar of a CLI chat also shows and sets the CLI's mode (Pedir aprovação, Planear/Só leitura, Aprovar por mim, Acesso total), model (a preset list plus "Outro modelo…" as an inline themed field) and reasoning effort, each displaying its current value. Mode, model and effort are launch flags: changing one restarts the CLI and resumes its own session (`adr/ADR-0100`). Account applies to the
next CLI launch; changing engine or account starts a new terminal. A "Contas CLI" workbench drawer manages the account profiles of both CLIs and shows their consumption and limits, as remaining (counting down from 100%, the default) or as used, chosen per user (`adr/ADR-0100`). The retired
Codex side panel does not exist.

## Desktop ChatGPT composition (v1.2)

Wharness Desktop composes the real ChatGPT web surface inside the Agent inspector using a native Electron `WebContentsView`. The request-bound automated surface is labelled **Engine**. A separate **ChatGPT** tab provides an ordinary, project-scoped human ChatGPT browser with no Wharness scraping, prompt submission, bundle supervision, recovery, affinity, or account automation. ChatGPT transport intent is controlled from the **Wharness chat composer**, not from manual artefact cards in the Engine header. Compact composer selectors represent the artefacts that will accompany the next iteration: project context, planner prompt, execution result, execution error and user-provided files. A selected selector means that artefact is part of the next ChatGPT payload. Wharness MAY auto-select an artefact when it is required by state, including forcing fresh context after another Harness chat changes the project snapshot, and selecting result/error evidence after execution or repair; required selections must not be silently deselectable.

The composer transport menu exposes two independent boolean switches: **Bundle de requisição ZIP** and **Contexto remoto em tempo real**. The global selection is the default for every chat; a chat may override both values and explicitly return to the global default. Both-on and either-only are valid. Both-off is invalid and MUST be prevented or rejected before a planner request is created. The default is tunnels-only so ordinary requests publish compact live routes and do not create/upload a duplicate request ZIP; the ZIP remains an explicit compatibility/fallback option.

The visible ChatGPT composer always receives only a concise protocol bootstrap. With ZIP or ZIP+tunnels it points to the one inbound archive and all request data remains inside that archive. With tunnels only it explains how to validate and traverse the ordered live endpoints; the prompt and files themselves remain channel resources. The UI MUST NOT paste the complete request/prompt or distribute request files across additional ChatGPT attachments.

Every ChatGPT-bound iteration MUST retain a Wharness-side reference in the local Harness transcript containing the request id, phase, bound ChatGPT conversation when known, and artefact kinds sent. Execution observability history is also retained per Harness chat across frontend/Desktop restarts so reopening a chat restores its execution timeline/log context instead of starting empty.

The ChatGPT mirror occupies only the explicitly reserved viewport and stops when the tab is not active. Ordinary Wharnex dialogs are non-blocking internal windows: they MUST use `aria-modal=false`, MUST keep the surrounding workspace interactive, and MUST expose close plus minimize controls visually attached to the upper-right of the window. Their primary header and explicit grip are draggable pointer handles; dragging MUST ignore interactive controls and keep the internal window bounded inside the host viewport. Minimizing keeps the window state and dragged position alive and docks a restoreable entry at the lower-right of the main host window. The real ChatGPT view lives in the browser host and project windows show only its mirror, which is ordinary DOM: dialogs, menus and overlays render above it and never suspend it.

The ChatGPT browser chrome is compact by default. Once the embedded session is confirmed authenticated, authentication is represented by a single compact status icon; login-mode controls expand only on explicit interaction or when authentication requires attention. The Desktop ChatGPT surface MUST NOT expose duplicate manual cards for copying/sending context ZIP, prompt or result bundle, and the legacy manual fallback panel is removed. Beside the operating-system browser action, the compact header exposes **Abrir no navegador interno**; it opens the linked conversation (or ChatGPT home when no conversation is linked) in a reusable detached Electron Chromium window that shares only the dedicated ChatGPT browser-session partition and carries no Wharness automation or privileged bridge. Authentication exposes two first-class choices in the ChatGPT panel. **Login incorporado** keeps compatible login flows inside the sandboxed ChatGPT view; if Google is selected, the UI/backend automatically promotes the flow to secure external login rather than leaving the user on Google's embedded-browser rejection page. **Login externo (callback)** launches a real Chrome/Chromium/Brave process with a persistent Wharness-owned profile under Electron `userData` and always begins again at `chatgpt.com/auth/login`, never from an intercepted provider URL. While that browser is active the embedded ChatGPT view is hidden and the banner explains that the authenticated callback is detected automatically and the ChatGPT session is relayed back into Wharness. On success the browser window closes but its dedicated profile remains, allowing subsequent login attempts to reuse the Google account and ChatGPT session. A visible **Chrome pessoal** action opens the normal system browser with its existing personal profile/session for convenience, but it is strictly manual and session-isolated: Wharness does not inspect that profile and does not claim callback/import from it.

The Agent chat composer MUST use the owning project's theme accent as a restrained tint across its composition surface. An empty draft without attachments or references MUST show a non-interactive decorative watermark reading "Trabalhando em <projeto>…" instead of a generic placeholder; it never becomes prompt text. The watermark stays centered in the editable area across chat engines. It scales with that area's width and height, capped at 24px in the main chat and 18px in the quick chat, and stays legible as a highlighted project-tinted cue. A surface that supplies its own explicit composer placeholder (such as the TODO composer) keeps it. While typing, the active-project cue MUST remain fully inside the composer, with its own layout space so clipping ancestors cannot cut it off or make it cover the editor. Long project names wrap, and reduced-motion preferences remain respected.

When focus enters the Agent chat composer from outside it, its contour MUST briefly highlight once with a restrained local fade (about 420 ms). Moving between controls inside the composer MUST NOT replay the effect. Reduced-motion preferences disable this decorative animation. Window focus alone MUST NOT trigger a splash or any screen-wide animation; the effect never moves content, steals focus or blocks input.

The Harness composer accepts user-selected files in Desktop manual-planner mode, subject to the configured system attachment-count limit (unlimited by default) and request-bundle transport limits, whether selected through the file picker or pasted from the native clipboard. The ChatGPT surface MUST reach a loaded, network-stable state before attachment preparation, independently of whether the user has already supplied a prompt. When ZIP transport is enabled, logical prompt/context/artifact/user-file selections are packaged into one request-scoped `wharness-input-<request_id>.zip`; the complete generated planner prompt lives at `prompt/wharness-planner-prompt.md`; primary project files live directly below `context/`; `@ref` project snapshots live below `ref-context/`; `@attach` material lives below `att-context/`; and `metadata/context-sources.json` records their mapping and authority. Direct uploads and artifacts remain outside all project-context roots. A nested context ZIP is not permitted. The prompt MUST NOT be pasted as ordinary text. A short bootstrap in the composer points ChatGPT to that inner prompt. The refreshed project context directory is included inside the request archive on the first prompt for a ChatGPT conversation, whenever the concrete ChatGPT conversation URL changes, or whenever the current project snapshot hash differs from the hash last sent to that conversation. Sequential prompts to the same conversation with an unchanged snapshot MUST omit duplicate context entries. This hash rule also refreshes a chat after another Harness chat or an external edit changes project content. Exactly one logical local input archive is created per ZIP-enabled planner turn. When it fits the configured per-part bundle limit, that archive is upload-confirmed unchanged as one attachment; when it exceeds the per-part limit, Desktop upload-confirms the canonical main part plus every ordered continuation part required to reconstruct it, bounded by the configured maximum parts per request. Transient start, network, or HTTP failures retry with bounded backoff, and retry exhaustion leaves the request unsubmitted with an actionable error. In Manual automation mode preparation MUST stop before submission; the UI exposes an explicit **Confirm and send** action so the user can visually verify the complete selected transport payload, including every multipart continuation when present. In a project automatic mode (`auto` or `auto_approve`), Wharness MUST populate the owned composer without focusing it and activate its structurally located send control only after required transport preparation is confirmed plus a conservative bounded settle delay. Renderer-level native input sent to a hidden Supervisor or Worker MUST preserve the already-focused trusted local renderer, so background transport and account maintenance cannot blur either the Agent or Orchestrator composer. It MUST retry until the ChatGPT conversation POST is observed or the bounded attempt cap is exhausted, and MUST fail closed rather than sending a generic Enter to whichever element happens to be focused. The UI MUST NOT claim automatic submission before transport confirmation. Automatic continuation begins only when the validated bundle download event is received.

User-selected Harness chat attachments are durable conversation artifacts. Before a message is sent, Desktop MUST persist a private local copy outside the target project, and the transcript stores only bounded metadata plus an opaque storage reference. Reloading or switching Harness chats MUST restore the attachment cards together with their messages. When possible, image attachments display a persisted visual thumbnail; other file types use a native file icon fallback. Opening an attachment is an explicit user action. Closing a Harness chat MUST archive it locally without deleting its transcript, ChatGPT affinity, or durable attachment directory. Only an explicit confirmed permanent deletion from the archived-chat area SHOULD remove its durable attachment directory. Legacy transcript entries that predate durable storage may remain metadata-only and MUST NOT fabricate recoverable content.

For file-selection retry, a failure before any provider upload request starts and an explicit HTTP rejection remain safely retryable. A network failure or completion timeout after the upload begins is not safe to replay because ChatGPT may already hold that exact file. In that ambiguous state Wharness MUST leave the request unsubmitted, surface an actionable recovery error, and MUST NOT select the archive a second time.

## Multi-chat conversation model (v1.2.6)

The Agent surface supports multiple Harness chats within the same workspace. A compact chat switcher must expose the active chat, create a new chat, and indicate whether each Harness chat already has a linked ChatGPT conversation. Closing a chat moves it to a recoverable archived area; that area can reopen the chat or explicitly delete it permanently with confirmation. Each chat keeps its own Harness transcript and orchestration session. Preparing a prompt, waiting on ChatGPT or executing a plan in one chat MUST NOT disable navigation to another chat or make that parallel chat unusable; asynchronous completion must remain attributed to the owning chat instead of overwriting whichever chat is currently visible. Because the native Supervisor paints above React, selecting or creating another chat MUST hide the outgoing native surface at switch intent, before any asynchronous Session restoration/creation; an in-flight initial/user-directed write continues only in its hidden owned Supervisor slot. The new local chat opens immediately, but its remote Supervisor surface MUST remain deferred until that different chat's composer transaction has completed: the authenticated provider partition is shared and exposing a second surface mid-write can reflect cross-tab draft state even when the physical write target is correct. Every asynchronous preparation step MUST retain and revalidate the captured physical Supervisor entry instead of looking it up again from mutable selected-chat state. Planner workflow, repair and delivery continuations are background jobs that act on the chat's own conversation, so they run on that chat's bound Supervisor — the renderer that is already there — and MUST NOT reveal or focus it, change which Supervisor is visible, or take a slot from another chat's live request. Small account work stays on hidden Workers. Translation uses a separate hidden one-shot Translator created on demand and destroyed when its request settles. Neither path may allocate, rebind, reveal or focus a Supervisor.

Same-origin ChatGPT authentication redirects (`https://chatgpt.com/auth/...`) MUST remain visible in the owned embedded surface and MUST NOT automatically hide that surface by starting External mode. New views default to Embedded authentication; the user may explicitly choose External mode, and third-party OAuth that is incompatible with embedded user-agents (notably Google) still crosses the managed-browser boundary. Explicit ChatGPT `loadURL` operations MUST be serialized per owned view so redirects/reloads cannot leave competing unresolved navigations or strand the local loading fallback.

The ChatGPT panel has one-to-one conversation affinity with the active Harness chat. Selecting a linked Harness chat automatically restores its `chatgpt.com/c/...` conversation. An unlinked chat opens the ChatGPT new-chat surface, arms affinity as soon as that trusted surface is observed (even during loading), and binds the first concrete conversation URL created for it after navigation. A concrete conversation already linked to another Harness chat MUST NOT be duplicated. Once established, the binding is immutable for that Harness chat. Browsing another conversation does not expose a rebind action; the UI can only restore the linked conversation. Pressing **Send** while another concrete conversation is visible restores the linked conversation before transport and never redirects the request.

When integration produces a true conflict, the Agent MUST stop at an explicit choice instead of dispatching GPT automatically. The Plan view shows the integration queue, affected paths, and two primary actions: **Resolver manualmente** and **Resolver com GPT**. Manual resolution opens an app-owned three-way merge workbench inspired by IDE conflict tools: **Atual** on the left, an editable **Resultado** in the center, and **Recebido** on the right, with per-side accept actions, a base-common view, a per-file resolved state, and support for delete/modify cases. The operator may resolve every file there and apply, or resolve a subset and choose **Delegar restantes ao GPT**; manually completed paths are visibly authoritative and cannot be changed by the delegated model. Choosing GPT sends only the focused `harness.conflict/v1` support request and fresh bounded context through the same ChatGPT conversation already linked to the Harness chat. It does not create, navigate to, or supervise an auxiliary provider conversation. The user can cancel the conflict by rejecting the full pending candidate; a late bundle for that cancelled request is rejected as non-pending.

For a new unbound chat, the post-submit transport waits until the concrete `/c/...` URL is stable and the owned page has finished loading before announcing the definitive binding candidate. A transient ChatGPT creation URL whose conversation id begins with `WEB:` is not definitive and is never persisted. The application controller listens for that candidate independently of the Inspector tab, reconciles missed events from every chat's Desktop state, persists it to the owning Harness chat, and confirms it with Desktop. Hiding, switching away from, returning to, or never opening the ChatGPT pane therefore MUST NOT prevent automatic binding or navigate a submitted unbound renderer back to home while its definitive URL is pending.

While an expected Auto bundle is pending, Wharness presents bounded self-recovery rather than leaving the request silently stuck. Each owned ChatGPT view disables Chromium background throttling, so hiding the native view or moving focus to Editor/Terminal does not intentionally throttle its timers. Recoverable connection/socket/DNS/proxy/TLS/HTTP2/QUIC, main-frame, allowlisted conversation-resume, HTTP 5xx, repeated DOM-probe, stuck-load or renderer failures re-hydrate the same owned ChatGPT page by reloading it; HTTP 429 and an account-wide rate-limit gate suspend the whole provider for the duration configured in the **Policies** tab (seven minutes and thirty seconds by default, bounded from one to sixty minutes) while the affected chats stay queued and keep their attempts. Expiry does not release either pool by itself: exactly one Worker first reloads its current trusted ChatGPT URL and confirms structurally that the rate-limit gate is absent. A fresh 429 or a surviving gate opens another configured suspension; an unavailable, ambiguous, authentication or verification surface keeps claims stopped and retries the confirmation later. Only a healthy confirmation resets the provider and resumes work, without spending a task attempt. Wharness reports rate-limit suspension as provider state, never as a request that needs a person. Recovery MUST distinguish a fault-only probe from a complete liveness snapshot: absent DOM/liveness fields are unknown, never evidence of silence. The Desktop tracks allowlisted in-flight ChatGPT conversation requests, and silent or ambiguous structural state MUST NOT reload or inject a processing-recovery prompt; it raises human attention while the request remains recoverable through the guarded manual action. A positively completed response with no expected bundle is reloaded once before the normal bounded delivery-continuation prompt. If the surface remains unavailable or transport retries are exhausted, automation pauses and requires human intervention rather than waiting silently until TTL expiry. Detection is language-neutral and does not read localized ChatGPT status prose.

The rate-limit suspension scope is Worker-only: the **Policies** tab reports the durable cooldown as “Workers suspensos”, while Supervisors and Translator remain active. The **Agentes** tab additionally offers manual Worker suspension for either all ordinary Worker types or a selected set of validated task types. Account-maintenance and title types start selectively suspended by default, and the UI shows the active count/scope. This paragraph supersedes the broader whole-provider wording in the preceding historical description.

Anti-bot/CAPTCHA/Turnstile, authentication and access-block conditions are detected only through allowlisted structural selectors/URL/title state; generated assistant prose is not inspected. An authentication gate is either a `chatgpt.com/auth/*` route or ChatGPT's visible structural sign-in controls (`data-testid` `login-button`/`signup-button`) on any trusted page, because a signed-out or token-rejected session can stay on `chatgpt.com` and still render a composer. Every file upload MUST check these gates before selecting a file: a detected gate is human attention, not a transport fault, so the upload stops without consuming its bounded retries and the owning task returns provider-wide attention instead of failing into its own retries. While such a human gate is active, automatic reload/prompt recovery is paused so Wharness does not reset the challenge. The owning window raises operating-system attention (notification when supported plus taskbar/dock attention) and the Agent command bar keeps a persistent **Ação no ChatGPT** control. Activating that trusted control may switch to the affected Harness chat and ChatGPT tab because it is an explicit human action. The notice clears only after the structural gate is gone and the compositor is usable, or after a successful relevant transport recovery. Recovery state remains per Harness chat/request and MUST be bounded to avoid infinite reload or prompt loops.

## Project bootstrap and settings (v1.2.17)

The initial workspace surface offers three first-class project entry paths: open an existing folder through the operating-system directory explorer, create a new project below a selected parent folder, or clone a Git repository. Git clone states that recursive submodules are included. Manual project-path typing is a browser fallback, not the primary Desktop workflow.

An opened workspace exposes project settings from the top bar. The settings surface edits the context portion of `whaness.yml`: automatic pruning, include patterns, exclude patterns, and maximum per-file size. Saving reconstructs the session context immediately and keeps mandatory security exclusions visibly non-overridable. Restored sessions whose config file was removed must recreate the validated default before presenting settings; load failures show an actionable retry state rather than an indefinite loading message.

## Context transparency explorer (v1.2.17.4)

`Contexto do Wharness` is an inspection surface as well as a configuration dialog. It presents summary counts/bytes, file and folder views, every top-level project folder and root file with its final status, an exact searchable/filterable list of files included in the current ZIP, excluded paths with rule/reason, available size/creation/modification metadata, size-impact highlighting, and the complete effective exclusion/inclusion rule catalogue. The inventory can be ordered by name, type, size, creation date or last modification. Eligible files and folders can be explicitly included/excluded from this surface and the context is rebuilt immediately; mandatory security decisions remain visibly locked.

The final-context list defaults to included files because that is the payload the planner receives. Included, excluded and all-item filters remain available, with bounded incremental rendering for large repositories. Security rules are visually distinguished from optional project/heuristic rules.

The terminal is a full `xterm` Host PTY surface rather than a command form. Typing, paste, cursor movement, history, completion, `Ctrl+C`, interactive prompts and terminal editors flow to the PTY; ANSI output and resize events flow back continuously. The top chrome is one compact line containing terminal tabs/names, per-tab close/rename, connection status, reconnect, resize, split/detach and new-terminal actions. Normal UI does not expose Sandbox/Host selection, sandbox network/reset controls, or a separate `HOST DIRECTO` banner. Opening/creating a terminal tab is the explicit human Host gesture. Each tab persists its stable terminal id so renderer/Desktop/backend reloads reconnect the sidecar-owned PTY instead of creating a new shell; explicit tab close remains destructive. An Editor run action creates a new Host terminal tab, leaving existing PTYs alive. Clicking a terminal hyperlink opens it directly through the application's window-open path (the system browser on Desktop): only `http`/`https` links open, other schemes are ignored, and xterm's default native `confirm()` prompt is never used.

## Harness message affordances (v1.2.18)

Every sent or received Harness transcript message displays a local date/time and exposes a compact copy action without changing the stored message content. Harness/agent responses are rendered as sanitized GitHub-flavoured Markdown so headings, emphasis, lists, tables, links and code blocks remain readable; user-authored transcript text stays literal. Legacy messages without a stored timestamp may be migrated to a bounded local fallback timestamp when loaded.

## Content density and interface copy (2026-10-16)

Operational typography uses one compact hierarchy at the default UI scale:
secondary metadata approximately 12px, controls/labels 13px, reading text 14px,
panel titles 15px, section headings 16–17px and major headings at most 19px.
The persisted UI/panel scale still applies; normal and compact density share
these font sizes and differ in control spacing. Generic Tailwind text sizes
and the workbench semantic tokens must use this same hierarchy rather than
introducing a second oversized scale. Editor and PTY font preferences remain
independent.

Prefer a title, state and available actions over repeated explanatory paragraphs.
Settings-page introductions may remain as heading tooltips/accessibility hints.
Remove boilerplate from tool headers and empty states; keep actionable errors,
unsaved-change prompts, permission/host-impact warnings, provenance and the
consequences of destructive operations visible. User-authored content and
runtime evidence must never be shortened or translated as interface copy.

## Composer, typography and self-evolution confirmation (v1.2.26)

- The artefact selectors belong **inside the Wharness message composer**, visually adjacent to the textarea and send action. They are not a separate header toolbar.
- `Prompt` is the semantic core of a ChatGPT-bound planner turn; required/automatic artefacts must be visually distinguishable from optional user-selected artefacts without relying only on colour.
- The visible 100% typography setting is the central readable baseline, internally calibrated more generously above the former compact baseline. Settings expose a symmetric-around-100 wider bounded UI scale (40%-160%), allowing up to 60% reduction or enlargement from the central value, plus curated interface and monospace font stacks, persisted only in Wharness local UI state. The preferred pairing is Inter/Manrope for interface text and JetBrains Mono for code/logs, with system fallbacks. Small fixed UI font declarations participate in the same scale so changing the preference affects the whole workspace instead of only selected panels.
- A successful self-evolution host build MUST present a confirmation modal instead of restarting immediately. Dismissing the modal leaves a persistent compact restart-required indicator that reopens the confirmation. The pending transaction remains rollback-capable until restart is scheduled.

## Project Git surface (v1.3.4)

The Agent activity rail exposes a **Git do projeto** drawer, badged with the
number of applied-but-uncommitted changes so that state is visible without
opening the panel. The badge refreshes when an Apply could have changed it,
never on a timer.

The multi-project shell header uses the project Git identity in the operational
slot before the mode selector: it shows the active project's current working
branch and root project version, never the Wharnex instance id/version. The badge is
interactive and exposes branch switching plus fetch, pull and push for the
active embedded project's Session. A same-origin child publishes its Session id
to the shell; after a mutating Git action the shell asks that child to refresh
its Session so conflict state and branch metadata stay coherent in both
surfaces. Missing root project version remains an Engine concern and is created by the
project-version service before the Git overview is returned.

The multi-project shell header is the operational window chrome. The frameless
Electron window keeps the workbench toolbar and renderer-owned minimize,
maximize and close controls in the same themed 48px title strip. The controls
use narrow preload operations and inherit the active Wharnex theme. Unused
header chrome stays draggable while buttons, fields, menus, dialogs and window
controls remain interactive no-drag regions.

The panel presents, in one read: the project's commit mode; the current branch
with its ahead/behind counts; local and remote-tracking branches; the pending
commit queue; and the recent history. History scope may be the current branch,
an explicit selection of several branches, or all branches; the graph keeps the
selected refs visible together instead of forcing one-branch-at-a-time review.
Each commit is marked as Wharnex-originated
(decided by its `Request-Id` trailer, so a change the operator committed
themselves is still recognised) and as pushed or still local. A repository that
cannot be inspected states why rather than rendering an empty panel.

In **Alterações**, retain the superproject and show only submodules with local
changes or outgoing commits, including commits on a branch without an upstream.
History and Branches retain the complete repository inventory. **Alterações
pendentes** exposes **Commitar tudo** and **Commit e push** beside the shared
commit message; **Enviar commits** publishes existing outgoing commits from
either changes subtab. Collective commits run from nested submodules toward the
superproject and record the resulting gitlink updates with the same message.
Show all affected repositories during review, including parents whose gitlinks
will change after their children commit. Commit and push first reviews the
commits, then recalculates and confirms the outgoing diffs before publishing.
Collective pushes run children first and stop on a failure or conflict, reporting
completed work and refreshing the panel; they never claim atomic rollback.
Missing identities, unresolved conflicts, detached HEADs and missing remotes
expose actionable reasons before the affected collective action can run.

**Publicar projeto** is reachable from every Git section and reviews all project
repositories together, including nested submodules and repositories whose local
outgoing count is zero. It refreshes the complete inventory before review and
publishes existing commits on each current branch to its configured remote,
children first and the superproject last, after one shared confirmation. It
does not create commits or initialize unavailable submodules. Every repository
must be available, on a branch, without unresolved operations, and have a remote;
otherwise the review fails before any push. Report each completed repository,
including those already up to date, and identify the failing repository and
completed work if publication stops. Existing selective and outgoing-only
publication actions retain their scope.

Every action here is an explicit human action and is never reachable from a
model plan. Pending records may be committed in full or selectively; a
selection that would fold an earlier unselected record into a later one is
refused with the blockers named, because the commit would otherwise carry the
wrong message. Discarding a record MUST be labelled as removing only Wharnex's
note — the files are never touched. When the repository has no configured Git
identity the panel says so and disables committing, since a manual commit is
the operator's own and is never attributed to a bot.

Pushing is confirmed explicitly and reports its own outcome in the operator's
terms, including the case where the remote's work was integrated first and the
case where that integration conflicted — which publishes nothing and states so.
An active Git conflict awaiting resolution is shown as such, and the commit-mode
toggle is presented as fixed for a self-evolution project, which always commits.

## Unified Agent surface and activity drawer (v1.2.39)

The Agent mode is a stable two-column workspace: Harness chat remains on the left and the right inspector switches between **Plano**, **Execução**, **Engine** and the automation-free **ChatGPT** surface. With the activity drawer closed, the default split is 60% Harness chat and 40% inspector; the divider is pointer-resizable, has an accessible label, persists the user's width locally, and preserves a 480 px minimum for Harness chat plus a 400 px minimum for the inspector/Engine surface. A restored width is clamped again against the current viewport before use, so stale geometry cannot create dead space or squeeze the native ChatGPT surface below its usable minimum. Native remote renderers remain suspended whenever their own tab is not visible or a Wharness overlay occupies their viewport.

A narrow IDE-style activity rail lives on the left edge of the workspace shell, beside **every** mode surface — Agent, Editor and Orchestrator — not inside one of them. The rail, the drawer it opens and that drawer's width are shell state: switching mode MUST NOT change which panel is open or how wide it is, and the drawer MUST be rendered once rather than once per mode, so a polling drawer is never mounted several times over. The drawer occupies a third of the shell by default, leaving the mode surface two thirds; in Agent that surface splits evenly again, so drawer, chat and inspector each hold a third of the whole. With the drawer closed the Agent chat keeps 60% of the usable width and the inspector 40%. Every drawer opens at the same width regardless of which one it is and every drawer MUST offer its own close control in its heading. Attention routing, following a Worker and mode switches MUST NOT close a drawer. The only automatic dismissal is layout arbitration: when simultaneous left and right tool windows or a viewport resize would violate the persistent center's minimum width, the previously open opposite/secondary tool window collapses while retaining its last width for the next opening. The interactive terminal is likewise shell-level and reachable from every mode through the rail; it stays collapsed by default, spans the complete bottom edge below both side rails and the active mode, and its top divider is pointer-resizable. Hiding the terminal or receiving a replacement Session for the same project MUST preserve every live PTY; only a project-path change or explicit terminal close may discard one. Its controls are icon-only, keyboard accessible and expose semantic labels/tooltips. The active chat has a fixed/sticky header above the scrolling transcript; **Exportar ZIP** lives there as an icon-only, keyboard-accessible control with a semantic label/tooltip (not in the activity rail) and downloads a fail-closed diagnostic ZIP for the active chat. The export MUST contain the retained local transcript, GPT responses correlated to request ids when available, complete backend audit history for the session, the frontend event cache, execution/terminal command events including exit/success/error/output fields retained by the audit layer, current execution/Policy/change snapshots, permission/approval/block events, request lineage, and every persisted chat artifact with its exact bytes. Main and repair artefact bundles are grouped as `bundles/main/{request,response}` and `bundles/correction/{request,response}`. A missing persisted artifact MUST fail the export rather than silently produce an incomplete diagnostic archive. The export MUST NOT inspect ChatGPT cookies/storage, unrelated conversations, or bypass the existing audit redaction/secret-exclusion boundaries. **Chats arquivados** provides date/time, search, synchronized local/remote rename and contextual name generation. Selecting an archived chat opens a temporary read-only transcript preview with an explicit restore action; it does not create a tab or permit requests/processing. Restore cost is bimodal, driven by the backend chat archive lifecycle (see ADR-0031, `SoT/ARCHITECTURE.md`): within the 72-hour grace window it is an instant state flip indistinguishable from any other action; once the passive compaction sweep has folded the chat's backend-owned artifacts and logs into one package, restoring first shows a brief extracting state while that package is unpacked back into place before the chat becomes fully usable again. The local transcript itself is always available immediately either way — only the session's artifacts/audit history are subject to the slower path. **Project** opens the same searchable project tree capabilities as Editor: clicking a file opens it directly in Editor, while create file/folder, rename, delete, refresh, path copy and context actions remain available. **Planos** and **Execuções** open project-wide drawers across active and archived chats. The execution drawer loads the selected session's bounded durable audit history instead of relying only on the summarized `ExecutionResult`, merges live events for the active chat, and lets the operator switch between the selected execution and whole-session scope plus text filtering; raw sanitized event payloads remain expandable so transport, verification, Policy, repair and host-Apply evidence is inspectable without exporting the chat. A permanent **FIFO** control opens the per-project execution queue even when empty and identifies active and ordered waiting work. A separate **Tarefas** control exposes the durable ChatGPT-agent queue **for the project it is opened from**: it lists every active `PENDING`/`WAITING`/`LEASED`/`RUNNING` task whose `project_id` is that project, identifies the Worker owning a lease, and shows queue age, last durable activity, attempts, scheduling/lease timing, request/chat/lineage identifiers and the latest task error when present. Its counters MUST come from a queue aggregate filtered by that same project, never from the unfiltered account-wide aggregate. Another project's tasks MUST NOT appear in it in any form; work belonging to other projects MAY be surfaced only as one aggregate count, so the operator can tell that the shared agent pool is busy elsewhere without being shown what it is busy with (see `adr/ADR-0044`). This view reads the durable backend queue rather than reconstructing tasks from transient Worker callbacks, and refreshes only while its drawer is mounted. Each task card additionally exposes contextual navigation actions, offered only when the task's own durable fields resolve a target rather than guessed from partial data: **Acompanhar instância** appears only while the task carries a resolvable Worker lease and switches to Agent · Engine following that exact Worker instance, mirroring the runtime drawer's own **Seguir (flow)**; **Ver chat** appears only when the task's chat or session identifier resolves to a live Harness chat and switches to Agent on that chat; **Ver orquestração** appears only for a task whose origin is the Orchestrator planning pipeline (`ORCHESTRATOR_PLAN`) and switches to the Orchestrator Overview, which always opens on its durable planning queue rather than a previously left section. The Orchestrator Overview's own durable planning queue (**Em planejamento**) exposes the same **Ver chat** action per entry, resolved from the identical durable task record that backs it, so an in-flight planning request is never a dead end about which chat is producing it. Its own **Acompanhar instância**, however, does not leave Orchestrator: it embeds the same live Worker interaction inline, right below the planning queue, using the same underlying bridge calls as Engine's **Seguir (flow)** and the runtime drawer's **Interagir aqui** against the one shared native Worker pool. It follows the same overlay-suppression rule as every other embedded native view — closed while a trusted overlay is active over it, reopened once the overlay clears — and offers its own **Parar de seguir** to release it.

The active Agent Inspector treats a Main Request as the durable audit boundary for both **Plano** and **Execução**. Those surfaces MUST load the complete persisted event ledger on demand rather than treating the bounded live-stream/local browser cache as history. Both surfaces read chronologically like the Harness transcript: each Main Request appears as a collapsible block ordered from oldest to newest, its subplans and subexecutions likewise run oldest to newest and are numbered in that order, the newest Main Request is the one open by default, and entering the surface positions the reader at that newest tail at the bottom rather than at the oldest head. **Plano** lists every recorded plan/correction as its own expandable subplan row with the full execution contract, while **Execução** groups each correlated request/iteration round as an expandable subtask and preserves every process/command, stdout/stderr, Policy/verification event, error, success and host-integration event inside that hierarchy. Hierarchy headers stay compact and use one custom disclosure chevron with the native details marker suppressed; when the current plan is expanded inside a subplan, its execution contract becomes a compact control strip instead of a second full-size header. The Main Request plan, each subplan, the Main Request execution and each subexecution expose an icon-only, keyboard-accessible Markdown export that preserves the identifiers and complete normalized plan/timeline data without toggling the disclosure. Historical plans are read-only. The **Tarefas** detail for the same Main Request uses the same complete durable ledger, so a later request or application restart cannot erase the audit trail.

Internal non-blocking windows opened from an activity drawer MUST survive switching to another workspace tool or menu, whether they are open or minimized. The visible window layer and minimized-window dock MUST live on a stable shell-level host outside any drawer subtree that may be hidden, while the drawer that owns live internal windows remains mounted only for as long as at least one such window exists. Inactive retained drawers MUST stay visually and interactively hidden, and closing the last owned window MUST release that drawer so polling/heavy drawer effects do not remain active indefinitely.

Execution actions belong to the unified Agent tab bar. The available Execute action is represented by a compact play icon with an accessible description that still distinguishes Protected sandbox execution, approval-required execution and Unprotected host-direct execution. A verified Protected candidate never exposes a normal host-Apply approval action; Reject may remain available where state permits, and Apply retry may appear only for a concrete failed/blocked integration recovery. Workspace-topbar operational badges such as self-evolution, Auto, host-direct and planner mode are icon-only; color is supplementary and every icon has a tooltip/ARIA label so status is not encoded by color alone.

## Application-owned dialogs (v1.2.37)

- Browser-native `alert()`, `confirm()` and `prompt()` surfaces are **prohibited** in Wharness product UI. Information, confirmation and textual input MUST use Wharness-owned dialog primitives so styling, language, accessibility, focus behaviour and safety semantics remain under application control.
- Application dialogs MUST present a clear title, supporting copy when needed and explicit action labels. Warning/danger confirmations MUST identify the consequence before the primary action; destructive actions MUST NOT rely on colour alone.
- Dialogs MUST be keyboard operable, trap focus while open, restore the previous focus target on close, support Escape cancellation when cancellation is valid, and expose `role="dialog"` or `role="alertdialog"` with `aria-modal="true"`.
- New native browser dialog usage is a lint failure. Product changes that need acknowledgement, confirmation or short textual input MUST extend/reuse the shared application dialog layer instead of introducing ad-hoc browser prompts.

## Conversational semantics, planning and activity (v1.2.27)

- The composer action rail sits at the **bottom inside the composer**. Artefact/file/Plan-first controls are compact circular buttons; selected and automatic states must remain understandable through shape/marker/tooltip as well as colour.
- Project execution choices also live in that composer action rail as compact icon groups: **Protected / Unprotected** for execution containment and **Manual / Auto / Auto + Aprovar** for automation. The top bar may show status pills, but it MUST NOT duplicate these selectors. Self-evolution keeps Unprotected visibly disabled while preserving the existing Protected enforcement.
- The composer action rail also exposes one compact **Esforço** selector with `Low · 3`, `Medium · 8`, `High · 15`, `Extra High · 20`, `Max · 30`, `Ultra · 50`, and `Loop · ∞`. New projects default to `High`; the choice is persisted per project and synchronized to every chat session in that workspace. It bounds autonomous resolution attempts only while the Main Request remains unresolved; a successful host Apply ends that Main Request for every effort level, and any later improvement starts from a new user request.
- The composer action rail exposes a compact **Debug** toggle. Its tooltip and pressed state distinguish a standing diagnostic grant from the default one-authorization-per-Main-Request behavior; it never implies mutation authority.
- Selected execution-mode icons use calm semantic palettes instead of the generic dark/lime selected treatment: **Protected** uses cool blue, **Unprotected** restrained red, **Manual** warm amber, **Auto** green and **Auto + Aprovar** restrained violet. Icons, tooltips and `aria-pressed` continue to carry state semantics so colour is reinforcement rather than the only signal.
- Transcript surfaces distinguish `user`, `chatgpt` and `wharness`. Lifecycle automation text is a lightweight notice, visible ChatGPT processing/reasoning is a thought/activity surface, and neither is styled as an ordinary conversational bubble.
- Plan-first is an explicit composer mode. A planning turn cannot execute or carry patches. The resulting proposal is rendered as a plan card with reject and approve-to-implement actions. Approval creates a new direct request; rejecting it leaves the project untouched.
- The Plan tab is the informed execution decision surface, not a decorative summary. For enriched change bundles it renders the full Markdown plan, dependency changes grouped by service/scope, sandbox and host system-tool impact, verification commands, Policy reasons, and accept/reject actions together. Patch operations are presented as per-file additions/deletions and open the same Monaco before/after diff used by applied-change cards instead of exposing raw unified-patch text as the primary UI. When a plan contains patches, an explicit manual fallback lets the operator persist those raw patches under the project-root `patches/` directory and copy a safely quoted command batch that checks each patch before applying it and then runs declared commands/verifications. A pending debug plan identifies its host/sandbox target and rationale there.
- Plan, Engine and Execution tabs MUST NOT blink merely because activity happened. Unresolved state is represented by a stable count/alert whose title names the concrete pending condition and clears when the underlying condition resolves.
- Long chat histories preserve progressive disclosure. Rendered Markdown is memoized by source content, and the mounted transcript window MUST remain bounded while the reader traverses older history; older and newer controls move that window without losing durable messages, per-chat reader position, interactions, selections, attachments, or lifecycle state. Off-screen transcript items MAY additionally use browser layout/paint containment.
- While a ChatGPT-bound request is active, **Enter queues a new main request**. The queued request starts only after the active main request and every workflow/repair continuation belonging to it have completed. **Ctrl+Enter** is the explicit immediate-comment shortcut and keeps the comment bound to the active request and canonical bundle.
- Waiting main requests expose local controls to promote to comment, reorder, edit, remove and merge entries. The composer clears immediately after accepting either a main request or comment so input latency is never coupled to remote execution.
- Every implementation response still carries the protocol-level `## TODO` checklist, but the Agent UI extracts the latest checklist snapshot into a dedicated task surface near the composer and suppresses that raw section from ordinary transcript rendering.
- The Execution timeline keeps command output adjacent to its command. Streamed stdout/stderr is inserted immediately after the corresponding command event; final command payload output is only used as a fallback when streaming was absent.
- The Execution timeline groups activity by Main Request and labels each iteration as principal execution, error resolution, local information extraction, or conflict resolution. WHX lifecycle notices show their date/time and a navigable reference to the request that caused them.
- The Execution overview derives its headline/status from the latest explicit lifecycle state in that lineage, not from the mere presence of an older red failure item. Historical failures remain visible in the timeline; when a correction later reaches `execution.completed`, `host.applied`, `host.reverted`, or `host.restored`, the overview reports completion/recovery instead of remaining stuck on `Falhou`. A newer lifecycle failure becomes authoritative again.
- An active request exposes both **Retomar pedido** and **Cancelar pedido** where recovery is available. In the Engine surface these controls live in the compact toolbar beside the authentication/browser controls, together with a compact immutable request reference; they MUST NOT consume a separate full-width warning row. Cancellation ends the active chain and releases the chat for a new Main Request; it does not silently reject an already verified Protected candidate. Failure of the best-effort remote ChatGPT stop control MUST NOT prevent or misreport the durable local cancellation.
- The request shown by recovery controls, Inspector activity and alerts is one authoritative active request, derived from backend state rather than an arbitrary element of a historical pending-id list. A stale failure card cannot cancel or resend a newer request. Cancellation carries and validates that exact request id; successful local cancellation clears every request-scoped transport/review marker even when remote ChatGPT stop is unavailable.

## Request queue, artifact inspection and resilient delivery (v1.2.30)

- Composer send is visually anchored at the right edge. Normal Enter is the main-request path; Shift+Enter inserts a line break; Ctrl+Enter (or Cmd+Enter where applicable) is reserved for a same-task comment only while a request chain is active.
- Queue state is scoped to the Harness chat. Automatic dequeue MUST be serialized and MUST NOT start the next main request while the current session has pending manual request ids, workflow/repair work, a plan awaiting completion, or a self-evolution restart handoff.
- Iteration artefact indicators are interactive controls, not decoration. When Wharness has corresponding local evidence, clicking Context, Prompt, Result or Error opens that evidence without changing transport selection.
- Generic clipboard image names MUST be uniquified before attachment de-duplication so several screenshots copied as `image.png` can be sent together.
- Desktop canonical-bundle discovery may inspect only visible/accessible affordance metadata within the trusted ChatGPT surface. Exact expected filename remains preferred; a unique newest-assistant download affordance remains a constrained fallback and the downloaded ZIP validator remains authoritative.
- A downloaded response is shown as delivered only after backend persistence/validation acknowledges it. Temporary object-store or disk exhaustion keeps the retained bundle recoverable and presents a storage-specific retry action; it MUST NOT be mislabeled as a GPT/protocol correction or silently discard the response.
- If the newest assistant turn is positively complete and no canonical bundle has been detected after a short render grace period, Desktop may submit exactly one automatic same-request `keep continue` wake-up. It MUST NOT use `keep continue` as a polling/retry loop. The moment the exact response ZIP is locally validated, provider-facing recovery for that request is terminal immediately: Desktop aborts any prepared continuation and cancels queued recovery/await lineage even while local ingestion, Policy, Protected verification or host Apply still awaits acknowledgement. A second terminal response without the bundle requires human attention. User comments take precedence over the automatic wake-up.

## Readability, resilient composer and reversible change feedback (v1.2.31)

- The Wharness composer grows vertically with multiline text until the bounded composer maximum is reached. Only the text/attachment region scrolls after that limit; the action/footer rail remains pinned inside the composer so artefact/file/Plan-first/queue/TODO icons and the send action stay visible. Composer text uses a relaxed line-height, and the send action is aligned flush to the far-right edge of the internal action row. Manual vertical resizing and per-chat height persistence remain bounded by the same composer limits.
- Chromium spell checking is enabled for the composer with Portuguese as the preferred language (`pt-PT`, then `pt-BR`) and English as fallback when the corresponding Electron dictionaries are available. The textarea advertises Portuguese language/spell-check semantics to the renderer.
- Composer draft text, user-selected composer height, and direct file-attachment references are persisted per project/chat. Draft attachment bytes live in the Desktop attachment store and are rehydrated only when the referenced bytes can still be read; stale references are discarded instead of presenting an unavailable attachment as ready. Agent and Editor workspaces stay mounted while their mode is hidden so local component state is not destroyed by a mode switch; returning to Agent restores the same draft and surfaces.
- Long Harness transcripts MUST hydrate from the backend-owned durable transcript, open on a bounded window of the newest messages, and position at the tail before paint rather than animating from the beginning. A visible **Carregar mensagens anteriores** action MUST be present while older items exist; reaching the upper edge automatically invokes the same progressive prepend while preserving the reader's viewport. Once traversing history would exceed the mounted-item bound, the window shifts and exposes **Carregar mensagens mais recentes**; this is view eviction only and MUST NOT remove durable transcript data. New activity follows the tail only while the reader remains near the bottom. Switching between live Harness chats MUST preserve each chat's loaded history window and viewport in memory; returning to a chat restores the last reader position, while a chat left following the tail returns to the newest tail.

- An accepted Main Request submitted through the session messages API MUST record its original operator input in the session's bound durable workspace chat, including when no renderer submitted it. Outbound user entries converge by request ID with the renderer's optimistic item while retaining its attachment metadata; identical text in distinct requests remains distinct. `POST /api/workspace-chats/{id}/items` is a bounded, chat/session-ownership-checked, idempotent append/upsert using the existing transcript payload. The legacy whole-list `PUT` may replace renderer-owned entries but MUST preserve backend-authored entries omitted by a stale renderer snapshot. Append and replacement MUST serialize their read/merge/write per chat, and updates MUST publish session-scoped `workspace_chat.item_upserted` events carrying the owning chat ID and the item payload. Live updates and later hydration use the same request-aware merge, without interpreting generated remote prose or inventing request outcomes.
- No ChatGPT `WebContentsView` is ever composited in a project window, so Wharness overlays need no native-view protection and the mirror is never hidden for them. Closing or switching the active project MUST synchronously hide both its Supervisor surface and any Worker exposed by **Interagir por aqui** at the Desktop lifecycle boundary, before the project renderer can unmount or the project chooser can paint. Compact error notifications are not overlays and MUST NOT suspend the native ChatGPT view.
- Request, bundle-validation and execution failures MUST keep their complete actionable detail in the Harness transcript. Any companion error popup is optional local UI state, compact, dismissible and non-blocking: it MUST NOT render the full potentially unbounded error payload or carry the ChatGPT overlay-blocker marker, and SHOULD link directly to the corresponding error entry in chat. Project settings expose a local preference that can disable these popup notifications without suppressing chat error history.
- A successful host patch application produces a compact change summary in chat. Every touched file shows additions/deletions; selecting the delta opens the raw unified diff, while selecting the filename switches to Editor and opens that path.
- Every Protected change MUST obtain its informed execution decision before sandbox execution unless lineage consent already covers the exact Policy boundary. That decision — whether from the complete execution plan or an exactly bound Plano do Chat — also authorizes host integration after successful verification, in both Manual and Auto automation modes. The Plan surface and attention center MUST NOT ask for a second **Aplicar no host** approval. If integration later fails or blocks, a retry action may recover the already-authorized integration; Reject remains available where safe, requires explicit confirmation, discards the entire pending candidate, and clearly states whether the host remained unchanged or an attempted transaction was rolled back. A pending recovery candidate MUST NOT block a new main request; later patches may extend it and are re-verified on top of the full candidate.
- A change summary may offer **Reverter** only for the current successfully applied Protected plan when its mutations are patch-only and therefore deterministically reversible. Reverse apply performs a check first, applies patches in reverse order, and fails closed if the working tree no longer matches. Historical summary cards MUST NOT revert a newer current plan.
- Task comments are at-most-once per queued submission attempt. Desktop serializes flushing per ChatGPT conversation and keeps short-lived idempotency/fingerprint guards so timer/manual flush races or duplicate renderer dispatch cannot submit the same guidance repeatedly. Identical deliberate comments may be sent again after the short duplicate-suppression window.
## Multi-window and bound projects (v1.2.38)

- Agent and Editor share one persistent desktop project rail at the top of each Wharness window. The rail exposes **Bind projecto**, **Nova janela**, compact project buttons for immediate switching, and accepts an explicit complete local project path alongside the native folder picker.
- Binding another project keeps the existing project renderer mounted but hidden. Returning to it must restore the same in-memory Agent/Editor page state and must not cancel an already running request merely because another bound project became active.
- Every active Agent session receives the current snapshots of the other projects bound to the same window as explicitly named, namespaced related-project context. The primary project remains visually identified and owns that session's plan, Policy decision, sandbox, execution and host integration. When analysis finds that another project also needs a change, the operator switches to that already-mounted project and its Agent performs the change under its own independent informed execution decision; successful Protected verification integrates automatically for that project, and a failure or rejection in one root cannot partially authorize another root.
- The context identity used by ChatGPT transport covers the primary and every related snapshot, while the execution plan's `base_context_sha256` remains the primary manifest hash. A change in a related project therefore refreshes the transported context without making a plan appear to target several Git roots.
- A project already owned by another Wharness window cannot be opened concurrently in a second window. The rejection is actionable and the existing owner may be focused. The same canonical path can still be revisited inside its owning window without creating a duplicate binding.
- Inactive bound projects must suspend their native embedded ChatGPT surface so a hidden project's `WebContentsView` cannot paint over the active project. Native bounds for an embedded project include its frame offset.
- Self-evolution restart confirmation exposes three choices: **Mais tarde**, **Apenas esta**, and **Todas agora**. It is a close-of-task surface: it MUST appear only after the post-apply knowledge review is ingested and MUST show the applied per-file diff in the same representation used by the chat change summary. An Orchestrator task has no chat on screen to present it: when a task that changed Wharnex itself reaches REVIEW with its restart pending (and ready by the same rule), the confirmation opens on its own once for that task's Agent Session, and the top-bar restart indicator counts such tasks as well as the active chat. Because the transactional host handoff restarts the Wharness runtime, window/project layout is persisted before scheduling the handoff and restored on startup; the current-only choice prioritizes the self-evolution window while preserving the remaining window compositions.
- A canonically detected self-evolution workspace keeps a visible `WHX · AUTO-EVOLUÇÃO` badge even in the embedded multi-project layout. Its Agent activity bar exposes durable operational evidence since the latest reconciled self-evolution and an **Analisar melhorias com IA** action. Neither control is rendered for ordinary projects, even when their directory or display name resembles WHX.
- Each bound project keeps its live Agent/Editor surface mounted while switching, so its in-memory page state survives activation changes independently of other projects. A fresh process restore continues to use the existing safe Agent + Protected + Auto startup profile.

## Unified settings and remote storage accounts (v1.3)

- Project settings MUST use distinct, keyboard-accessible sections for appearance, context, Tunnel Provider, remote storage and local data instead of presenting an undifferentiated scrolling form.
- Tunnel Provider is the only remote ChatGPT transport configuration. It MUST list permanent-account providers before ephemeral compatibility providers, collect secrets only during enrollment, show whether DNS is permanent, and explain restart/rehydration behavior. Storage drivers remain configured in their own section for other purposes.
- Remote storage configuration is global to Wharness. The UI MUST support zero or more named instances, including several accounts of the same provider, and present a curated provider catalogue rather than requiring rclone terminology or manual JSON editing.
- Every instance MUST expose an explicit numeric priority and its own request-window, file-count, per-file, per-input, stored-object and storage-capacity limits. Zero is visibly documented as unlimited. Reordering instances MAY normalize priorities while preserving lower-number-first semantics.
- Drive, Dropbox, OneDrive and other OAuth-capable providers MUST expose a single connect action that launches browser authorization and returns the user to a visibly connected state. S3, WebDAV and Nextcloud MUST use provider-specific frontend forms; secret values are transient password inputs and are never re-rendered after enrollment.
- The empty instance list MUST clearly identify local ChatGPT attachments as the active fallback. The remote configuration surface MUST state the seven-day retention rule, HTTPS public-URL requirement and rclone-owned credential boundary.
- Typing `@` alone in the chat composer, before any keyword is complete, MUST open a menu of the available directive kinds (file/ref/attach/see, each naming its accepted aliases) rather than requiring the operator to already know and spell one out. Picking a kind writes its canonical keyword and colon in place and hands off directly into that kind's own value menu, so the two menus read as one continuous flow.
- Typing `@file:`, `@ref:`, `@attach:` or `@see:` (or any accepted alias) in the chat composer MUST open a keyboard-accessible menu: `@file:` searches the exact files in the current eligible context manifest, `@ref:` searches every project Wharnex has worked on before — open or closed — and then, after a `/`, that project's own files plus an explicit completion for the whole project, and `@attach:` offers a native picker rather than completions, because a path outside every project is not something Wharnex can complete from. `@see:` is a mandatory two-stage picker: it first offers one source — projeto atual, anexos diretos, a bound `@ref`, or a configured `@attach` — then lists only that source's files. It MUST NOT flatten files from several sources into one menu. Selecting a project first narrows the query, because naming a project and naming a file inside it are one intent at two levels; when no files are browsable, the whole-project completion MUST remain available instead of leaving an empty menu. A `@ref:` row for a project Wharnex has worked on before but whose context is not yet attached to this session MUST say so, distinctly from a project already attached.
- While a directive menu is open, `ArrowUp`/`ArrowDown` MUST move its active row cyclically without moving the editor caret; `Home`/`End` select its bounds; `Enter` or `Tab` confirms the active row; and `Escape` closes it. The active row MUST be conveyed through `aria-selected`, not only colour.
- Configuring what an attached directory sends MUST open as its own modal, detached from the composer — not a panel squeezed into the composer's limited height — because the inventory it shows can run to hundreds of rows and the decision deserves the screen a modal gets. It MUST reuse the same visual model as the project's own context configuration: the automatic-pruning toggle, the include and exclude pattern lists, and the inventory with a per-entry include/exclude control. It asks the same question about a different root, so it MUST NOT invent a second vocabulary for it. The panel MUST report what the selection actually admits — file count, bytes, excluded items — and MUST state truncation when a bound was hit.
- Selecting a result MUST insert the canonical directive **at the caret**, in the sentence where it was being typed, and MUST NOT move or duplicate it into a list elsewhere: the placement is what says which reference the sentence is about. The composer MUST render every completed canonical directive as an atomic, non-editable chip embedded directly in the editable text surface. The rich view is ephemeral: canonical plain text remains the persisted/submitted source of truth and every edit MUST reduce back to it without losing caret placement, selection, undo, IME, spellcheck or literal line breaks. An incomplete typed query remains ordinary editable text until the operator selects a complete result. Each chip MUST vertically centre a separated kind badge and readable label. On a fine pointer, the chip expands on hover or keyboard focus to reveal settings and removal; touch keeps both actions visible. The inline spotlight uses an eye icon. Clicking the settings icon on `@ref` or `@attach` MUST open the full context-selection modal directly; it reuses automatic recognition, include, explicit-include and exclude rules, and an unconfigured `@ref` inherits that project's own context configuration. Clicking the rest of a chip opens the anchored summary popover. Reference thumbnails use content-sized widths capped at 190px, bounded labels and compact 40px open controls. One reference-thumbnail tray MUST group completed canonical source directives and user-added composer content inputs, including uploaded images, above the editor so the operator can inspect the content references that will travel with the request. Transport artefact toggles already represented by the composer icon controls — including Context ZIP, Prompt, Result and Error — MUST NOT be duplicated in this tray. Repeated occurrences of the same completed canonical directive MUST collapse to one visual thumbnail without rewriting or deduplicating the canonical composer text. It is explicitly non-authoritative: only canonical markers already rendered as completed chips may appear there, incomplete typed queries MUST NOT appear, and canonical plain text remains the single persisted/submitted source of truth. Clicking a thumbnail MUST open a type-aware local viewer; uploads use the attachment viewer, project files use the project-file preview, chat/library artefacts use the artefact viewer, TODOs show their task detail, and ref/attach/see references show the resolved inventory or source-specific detail. The composer MUST show a visible live preparation/publication state while a Tunnel Provider publishes or updates the main-request channel.
- Saving validates and atomically persists the complete pool document. Because the remote pool is constructed during backend startup, the UI MUST show that a restart is required and MUST NOT imply that the edited instances are already active.

## Chat artifact downloads and bundle explorer (v1.3)

- Every Harness chat with persisted input/output ZIPs MUST show a compact bundle-exchange strip. The strip and its modal list MUST fail closed to real Wharness transport bundles: the artifact is an inspectable ZIP persisted with semantic `kind: bundle`, its filename parses as the canonical `whx_bundle_req|res_<chat>_<request>[_<subrequest>].zip` shape, the parsed request matches the artifact request id, and `req`/`res` agrees with input/output direction. Auxiliary or legacy-mislabeled `context`, `attachment`, `system-artifact`, `context-req_*`, `wharness-context-*` or other ZIP artifacts stay out of this gallery because their payloads are already carried by the transport bundle. The chat header strip MUST stay focused on recent bundle cards and MUST NOT repeat total, sent/received or rolling-quota counters. Each visible bundle exposes direction, canonical filename, byte size and entry count and opens the full modal list, which retains all transport bundles for that session; aggregate counts remain available in the Files surface instead of consuming chat-header space.
- The global rolling three-hour ChatGPT bundle quota is a workspace/Agent concern rather than chat-header content. The default sent-bundle limit is 80 and is configurable in global local-data settings; the single full quota surface lives in `WorkbenchStatusBar` at the lower-right workspace footer and shows sent/limit, received, percent remaining and a compact consumption bar, with quota pressure based on confirmed uploads. Clicking that counter MUST open an accessible popup listing sent, received and total bundles per task type for the same window; its totals MUST reconcile with the footer. All pools and bundle families, including UI discovery, controller steps, guides, translations, release notes and orchestration, contribute. Prepared artifacts without upload confirmation do not consume this counter; real repeated uploads and multipart parts do. Unknown task types remain visible. Historic received-bundle counts inferred from local delivery calls MUST be marked as estimates. `WorkspaceTopbar` and the embedded Agent command bar MUST NOT poll or duplicate the counters. The status-bar snapshot refreshes immediately when the active session gains transport-bundle artifact metadata and retains a low-frequency refresh fallback; opening the popup refreshes that same snapshot. The bundle-exchange strip MUST NOT poll or render the quota independently. The full quota surface MUST describe its values as a local Wharnex estimate rather than the provider account's authoritative quota. Reaching the configured limit produces a visible non-blocking warning on the footer surface: Wharnex MUST continue allowing new requests and bundle exchanges.
- Opening a bundle uses a Wharness-owned modal file explorer. It MUST support virtual folder navigation and breadcrumbs even when the ZIP omits explicit directory entries, opening bounded text files for preview, downloading an individual entry, and downloading the original bundle unchanged.
- A planner request created because deterministic restoration of a reverted change failed uses lineage kind `revert_restore`. Its input bundle MUST be visually distinguishable from ordinary repair requests in the exchange strip/explorer and labelled **Pedido · repor reversão**; colour is supplementary to that explicit label.
- Bundle inspection is read-only and MUST NOT extract files into the project workspace. Unsupported/binary files remain downloadable even when no inline preview is offered.
- Project settings expose global MinIO artifact retention in days. The default shown to the user is 30 days, and saving a new value applies to existing artifacts as well as future ones.
- Storage metrics include persisted MinIO artifact bytes so durable exchange storage is visible separately from local ChatGPT attachment copies and context/sandbox data.
- Artifact and Editor previews share the same safe viewer vocabulary. Text and Markdown are consumed as bounded streams; HTML is sandboxed; PDF, image, audio and video use native viewers with byte-range delivery. Office formats remain downloadable when no trusted local renderer exists. Byte-sized files are previewable, and preview eligibility MUST NOT depend on a 1 MiB all-or-nothing client read.
- Returned artifacts MAY be grouped by validated `harness.artifact-presentation/v1` metadata. A gallery supports mixed media/file cards, optional label/description, responsive `auto|grid|masonry|strip` layout hints, and `uniform|adaptive` sizing hints. Invalid or absent metadata falls back to the existing automatic `artifacts/` gallery.
- Opening a gallery card uses a Wharnex-owned internal-window viewer with previous/next navigation, ArrowLeft/ArrowRight, Escape, minimize/restore, original download, and a renderer/tool registry derived from trusted artifact type. It MUST NOT trap keyboard focus, because the surrounding workspace remains interactive while the viewer is open. Image transforms are non-destructive viewer state; HTML remains sandboxed; media uses safe native controls; text/Markdown/HTML may expose preview/source and wrapping without mutating the original.
- The Agent activity drawer is a same-level layout column that pushes and compresses chat/inspector. It MUST NOT cover the transcript or force any ChatGPT Supervisor slot to be destroyed merely because navigation is open. Exactly one Supervisor is visible at a time; the others stay bound to their own chat, each keeping that conversation loaded so switching back to it is a visibility change rather than a provider navigation, and any of them may finish an in-flight write while the active surface switches. A Supervisor card MUST say why a slot is still bound to its chat — the request's expected bundle, a settling delivery, a queued comment, an open transport or account operation, a pending human action — or the drawer shows a busy pool as a row of idle-looking cards. The native visible Supervisor `WebContentsView` MUST, however, be hidden while a blocking overlay is active in either the project iframe or its same-origin WorkspaceShell parent, so shell menus and application modals always render above the Engine; removing the blocker restores the Supervisor at the currently selected chat. Workers are hidden by default, but the drawer MAY expose **Interagir aqui** to bind one selected Worker view to a dedicated drawer host, or **Seguir (flow)** to place that same live Worker instance in the main Engine browser area. Both modes visibly preserve scheduler ownership, track layout/scroll changes, and hide the native Worker view as soon as interaction/follow ends or the local renderer/window disappears. Agent cards MUST use distinct semantic labels for at least **Ocioso**, **A escrever**, **A escutar**, **A aguardar**, **Chat sem jobs**, other active work, loading, error, stopped, and draining. Their colours group those labels into five situations only — **Livre**, **Em tarefa**, **GPT a responder**, **Em pausa** and **Com erro** — and the legend lists those five, so it stays readable; the exact phase is the card's text, and colour is redundant with that text, never the only signal. Current occupancy is reconciled from durable scheduler leases rather than transient renderer events alone. The agents panel is deliberately global, because the pool is shared across every open project: a card whose current task belongs to a different project than the surface displaying it MUST say so and name that project, or the panel reports no free Workers while every card it shows looks idle. It MUST expose that project's identity and nothing else about its task.
- An idle Worker card MUST let the operator select one or more queued tasks from the current project and pin them to that Worker, either in the Worker's normal policy mode or with task-scoped **Keep flowing**. A busy Worker whose current task belongs to the visible project MUST offer a temporary **Keep flowing nesta tarefa** action when no persistent Keep flowing policy already applies. The Tasks drawer MUST expose the reciprocal action on queued task cards: choose a concrete Worker and choose normal mode or task-scoped Keep flowing. The UI MUST make clear that a Worker remains single-flight even when several tasks are assigned and that task-scoped Keep flowing survives waits/reclaims of that same durable task and ends only when the task settles, rather than mutating the persistent Worker policy.
- The drawer's queue panel MUST present claimable backlog separately from deferred and guard-protected work, and MUST label the backlog age as the age of the oldest *claimable* task (see `SoT/OBSERVABILITY.md`). Presenting a deferred retention task or conversation-protected account task as pending Worker backlog, assigning either a queue position, or ageing the queue from one misreports an idle scheduler as stuck. Deferred tasks MUST show their execution date; guard-protected tasks MUST identify that they await runtime/conversation release rather than Worker availability. The panel MUST show only work still in the queue: settled tasks and any lifetime total are excluded, because the operator reads this panel to see what is waiting, not what already happened.
- WHX lifecycle notices render as a single-line summary by default (kind, date/time and short message) and disclose full text, request reference and actions through an explicit expansion.
- Chat transcript rendering MUST keep expensive work proportional to visible content without removing access to the full conversation: draft persistence is coalesced instead of synchronously serializing browser storage on every keystroke, collapsed long Markdown and oversized user prompts build only bounded previews until explicit expansion, closed lifecycle notices defer their rich body until first open, and artifact galleries key refreshes by stable artifact identity. The newest transcript interaction window MUST remain hydrated synchronously so current controls and content are immediately usable. Scroll-driven virtual-window changes MUST be coalesced to animation frames rather than forcing React state updates for every native scroll event. Older rendered entries MUST reserve their geometry with lightweight skeletons and, after approaching the viewport, hydrate through a shared one-item-per-frame queue that prioritizes the newest eligible entry. Visual collapse effects MUST avoid compositor-heavy filters when an equivalent static gradient is sufficient.
- Composer menus are anchored overlays outside the scroll-clipped message body. Reducing the composer height MUST NOT truncate the remote-context transport menu; a tall menu scrolls within the available viewport.
- The self-evolution evidence drawer uses compact metric cards, a distinct filter workbench and selectable event rows. Counts, projects, categories and timestamps must remain scannable in both Light and Dark themes without oversized raw event typography.
- The first Desktop toolbar exposes a tunnel-health action. Its modal orders configured tunnel instances by priority, shows each active public root URL and tests only a server-resolved configured root/status endpoint; it never accepts an arbitrary renderer URL.

## ChatGPT project and conversation lifecycle (v1.3)

- On a chat's first remote request, the local title is derived once from the request and the owned ChatGPT conversation is organized under the exact current project name with title `WHX: <local title>`.
- Account operations prefer a supported official provider capability and otherwise use the typed browser fallback. Private session cookies and undocumented consumer endpoints are not an API transport.
- The ChatGPT sidebar is collapsed after load and after account work. Local archive requires the owned remote conversation to be stopped when active and remotely archived first; unsupported controls surface an actionable error instead of silently diverging.

## Editor workbench execution and code intelligence (v1.4)

The shell terminal is a Host-only tabbed workbench rather than a single disposable panel. The operator may add as many terminal instances as needed, switch between them without unmounting inactive PTYs, close one instance independently, reconnect the active instance, and collapse/reopen the entire workbench without losing running commands or terminal history. Terminal identity and actions share one top line. The active tab remains the destination for explicit Editor execution actions.

The Editor exposes human-only run affordances for runnable source files, `package.json` scripts and concrete Make targets. `Makefile`, `GNUmakefile` and `*.mk` use a dedicated Monaco Makefile syntax mode; non-pattern targets declared at the start of a rule receive line run actions that invoke `make <target>` in the file's directory. Package-script discovery respects the package's declared manager and nearby lockfiles; running an action opens the terminal workbench if necessary and sends the command to the active PTY with the file's directory as working context. A selected code range may be sent with `Ctrl/Cmd+Shift+Enter`. This path does not create Agent operations and does not grant model access to the PTY.

Existing `.env`, `.env.*` and `*.env` files may appear in the human Editor and use the dedicated `dotenv` syntax mode even though those paths remain absent from Agent/model context and sandbox copies. Text changes auto-save after a short debounce with a visible saved/pending/saving state; `Ctrl/Cmd+S` remains an immediate save. Saving preserves the normal UTF-8, size, symlink and optimistic-concurrency checks; failures keep the draft dirty instead of silently discarding it, and creating, renaming or deleting protected environment files through Editor/Explorer remains unavailable.

For source review, the Editor may request a bounded read-only Git worktree diff for the selected editor-safe file and render it through the existing Monaco diff viewer. The server applies the same project-root, exclusion, symlink and UTF-8 boundary used by Editor reads before invoking Git. A draft that is still pending/failed auto-save is identified as such because Git comparison reflects only the saved worktree.

The shared Project Explorer and Editor also expose the current Git worktree state as operational context. Tracked modifications, untracked additions, deletions and unmerged paths carry explicit semantic markers; available line additions/deletions are shown without relying on colour alone. Directories aggregate descendant change counts, deleted paths remain reviewable even when they are absent from the filesystem tree, and the visible Git state refreshes on a bounded cadence so manual edits and changes made by another Agent become visible without taking ownership of those writes.

Monaco keeps normal language services and word completion across open models. In JavaScript/TypeScript, tagged template bodies using `html`, `sql`, `css` or `graphql` receive a subtle embedded-code affordance and context-specific snippets while the surrounding document remains JavaScript/TypeScript. This assistance is editor presentation/completion only; it does not reinterpret strings for execution.

## Workspace modes (2026-12-02)

Wharnex exposes only **Editor** and **Agent** (Agentic). The retired
Orchestrator has no selector, panel, planning API, schema, execution Worker,
bootstrap route or embedded-window mode. Existing persisted records remain
historical data and cannot create or resume orchestration work. Legacy launch preferences
select Agent. Agent execution, browser Workers and human CLI terminals retain
their existing security boundaries.

The retirement removes controls without redesigning the surviving shell or
bootstrap styling; those existing styling surfaces are an explicit scoped
exception to the Tailwind migration for this removal.

## Language preferences and Markdown translation

System settings expose an **Idioma** section with one interface-language selector and a multi-select set of Markdown translation targets. The interface selector exposes English and Português, with optional explicit system detection. Markdown translation targets include Português, English and Français. At least one translation target stays enabled, and the interface selection is persisted globally and applied to the browser document locale so language-aware browser/accessibility behavior follows the configured locale. The settings contract is extensible for additional languages in later versions.

The Desktop interface additionally owns a device-scoped `system | en | pt` preference (`wharnex.interface-language.v1`). A fresh device defaults to English. Explicit system detection matches English or Portuguese base language codes and falls back to English for other languages. Saved unsupported interface choices resolve to English. The existing trusted `windows.info()` response may include optional bounded `systemLanguages` metadata from Electron; older hosts and browser-only clients fall back to `navigator.languages`. This is a read-only extension of the existing trusted window-info boundary, with no new IPC command or remote-page access. An explicit choice overrides detection, survives reload and synchronizes across same-origin project windows. The existing backend `interface_language` field continues receiving the resolved language code; the Markdown translation-target contract is unchanged. Selecting a language must not remount the workbench or change file names, paths, editor contents, chat messages, diagnostics or execution output.

Interface localization uses explicit authored-message catalogs, never DOM text replacement or remote document translation. English is the reference fallback for localized surfaces; Portuguese source messages remain available. The current catalog covers the reviewed shell navigation, open-document list/context actions, quick appearance, workspace switcher, settings navigation/language page and operational-tool controls. Other legacy tools still require message extraction. The interface supports English and Portuguese. Unsupported legacy locale choices resolve to English. The next content pass adds explicit English messages for agent details, Docker conditions, knowledge controls, notifications, appearance and Markdown translation controls. The task/settings/chat pass additionally localizes TODO cards, task overview and filters, execution queue, workspace/bundle/context/data settings, project linking, tunnel controls, composer modes and reasoning choices, chat binding/recovery and saved/archived chat management, and native Codex engine/model/permission controls. User-authored task bodies, analysis, paths, chat titles and provider model names are not message keys. Whole-application English coverage is a remaining requirement, not an acceptance claim of these incremental changes.

Open-document selection uses a compact, bounded popover (up to 420px wide, 520px/70vh high and the available anchor space). Its header, search and footer remain fixed while the list scrolls. Search matches names and paths, preserves tab order, initially highlights the active file and supports arrows/Enter/Escape. Active-file selection and unsaved changes remain visible, names/paths remain untouched, and reopening resets the search.

Workbench rails, tool panes and content use distinct theme-derived surfaces. Both rails use the same filled active-tool tile and accent marker, with no hardcoded palette substitution. Tool panes have subtle bounded edges; hiding a tool still releases its allocation and preserves its live state.

Every session-owned viewer that renders a Markdown file/document MUST use the shared translation surface. The viewer keeps the original document as its source, offers a target selector populated only from globally enabled translation languages, and starts translation explicitly. The click enqueues one highest-priority, single-attempt task for the dedicated ephemeral Translator. Worker rate-limit suspension does not delay Translator creation or execution. While translating it exposes a bounded loading state; any execution failure terminates immediately with “A tradução falhou. Tente novamente mais tarde.” and does not replace or mutate the original. Once translated, the viewer identifies the active translated language and offers an immediate return to the original view. Translation is presentation state only: no file save, artifact mutation, bundle rewrite or project-knowledge update occurs as a side effect.

## Canonical tabs and dismissible header overlays

Semantic tabs MUST follow one workbench-wide visual grammar: a flat neutral strip, muted inactive labels, no pill/card fill for selection, and a thin accent underline on the active tab. This applies to Inspector sections, Git sections and change scopes, runtime-agent sections, conflict files, attachment paths, database views/object kinds, file-library levels, onboarding project-source tabs, project TODO state tabs, Agent header area tabs, chat resources, editor documents and terminal instances. The terminal, conversation, linked-project and editor-document resource exceptions are defined in `TABS.md`. All four resource strips restore main-branch natural widths and bounds; linked projects show complete names. Resource tabs keep their functional affordances such as close, drag/reorder, rename and horizontal overflow, with the original theme-accent active treatment retained for all four resource strips. Activity rails remain tool launchers rather than semantic tabs and keep their own treatment. Counts inside tabs use compact neutral badges and may inherit the accent-soft surface only for the active tab. New semantic tab sets MUST reuse this grammar rather than introducing a new pill, card or bordered-segment variant.

Header popovers and menus opened by a trigger MUST dismiss when the user clicks/pointer-presses outside the trigger+popover region and on Escape, while clicks inside remain interactive. Existing shell project menus, appearance switcher, alert center and the Git branch/actions popover follow the same dismissal rule; a user MUST NOT need to click the original trigger a second time merely to close a transient header overlay. Header transients are mutually exclusive: opening or activating another top-bar control closes the previous transient first, including the alert preview rendered inside the active embedded project frame.

The left/right activity-rail structure is a global workbench preference, not project state. Tool side, order and pinned-corner placement use one shared persisted layout for all projects; the most recent rearrangement becomes the layout for every project and already-mounted same-origin project frames synchronize to that update. Project-specific drawer visibility and geometry may remain scoped to the project.

## Non-blocking async loading and skeletons

Loading is part of the workbench interaction contract, not an implementation detail. New or materially changed pages, panels, drawers, chat tabs and heavyweight tools MUST keep navigation and already-available content responsive while slower code or data arrives.

- The application shell MUST render without awaiting optional heavyweight runtimes or remote/project data. Heavy surfaces such as editors, secondary drawers and infrequently used tools SHOULD use code splitting/lazy loading with a geometry-preserving skeleton fallback; a runtime may be warmed after the shell is interactive, but it MUST NOT gate the root React mount.
- Async data fetches MUST be started without blocking the initiating interaction. On a first load with no useful content, render a skeleton that approximates the final surface. During refresh/revalidation, keep the last valid content visible when it is safe to do so and expose a compact updating state instead of blanking the surface.
- Inspector chat tabs that depend on durable data, including Ficheiros, Plano and Execução, MUST use the same first-load skeleton/stale-while-refresh rule. Chat switching itself remains local-first: switch the tab, cached transcript and draft synchronously, then revalidate session/transcript data in the background.
- Long transcript history is the deliberate exception to animated shimmer: older entries use the existing static progressive transcript skeleton and hydrate near the viewport in bounded animation-frame work. The newest interaction window stays synchronously usable. This avoids replacing one loading stall with compositor/main-thread jank.
- Skeleton animation MUST respect `prefers-reduced-motion`. Empty states, failures and permission/policy decisions are not loading states and MUST remain explicit semantic UI rather than being hidden behind indefinite skeletons.
- A blocking wait is acceptable only when the missing result is itself a correctness or security prerequisite for the requested action. Such waits MUST be scoped to that action, not to unrelated navigation or application startup, and the reason should be documented near the implementation.

When adding or refactoring a surface, reviewers MUST treat synchronous root waits, blank loading screens, spinner-only placeholders for substantial content, and avoidable eager loading of heavyweight modules as UX regressions unless one of the explicit correctness/security exceptions applies.
### Knowledge and self-evolution drawers

The Knowledge drawer MUST present the durable catalog as individual categorized records, expose revision/count/search/category filtering, and provide an explicit **Consolidar com GPT** action when at least two records exist. Consolidation is visible chat work: it packages the whole durable catalog, creates the normal maintenance request, and uses the existing ChatGPT transport rather than silently rewriting records in the renderer. If the currently selected chat still owns an active request chain, the action MUST preserve that work by opening the consolidation in a newly persisted same-project workspace chat/session instead of rejecting the operator with an active-request error or replacing the active request identity. While a consolidation request itself is pending, the drawer MUST expose that state and prevent a duplicate maintenance round from the same chat.

The `WHX · AUTO-EVOLUÇÃO` drawer MUST treat operational events, eligible categorized knowledge, and imported files as distinct evidence sources in one dossier. Events remain independently resolvable; knowledge selection is read-only evidence and only categories permitted by `AI_PROTOCOL.md` appear. The panel should keep source switching, filtering, selection totals and the Analyze action legible in narrow side-panel widths without requiring horizontal scrolling.

## Worker interaction during automation

**Interagir aqui** and **Seguir (flow)** may surface an idle Worker for direct interaction. A Worker executing a durable task keeps its desktop-sized hidden automation viewport; a request to surface it in the narrow pane is refused with an actionable message. **Capturar imagem** remains available for observing that Worker without resizing the live renderer. While direct interaction is open, that Worker does not claim a new task.

The Orchestrator may follow several distinct Worker instances at the same time. Each follow remains bound to the task and Worker identity that opened it: opening a monitor for another task MUST NOT close, detach or replace an existing monitor for a different Worker, while opening the same Worker again MUST reuse that Worker's existing monitor window. A single Worker view MUST NOT be owned by direct interaction and monitoring simultaneously. Monitoring reparents the Worker's existing `WebContentsView`; it MUST NOT create another ChatGPT renderer, read remote content for the follow surface, or persist additional remote content. Closing one monitor returns only that Worker to its parked layout and leaves every other active monitor attached.

## UI Lab catalog, design and sessions (see `adr/ADR-0088`)

The UI Lab panel ("Teste de UI") lists tests and user guides
grouped by environment, in catalog order, each group naming its environment and
URL state. The operator-requested UI Lab refresh of 2026-10-06 uses restrained,
theme-aware surfaces, readable scaled typography and compact controls. A summary
shows passed, failed/blocked, truly running and queued/waiting counts; search and
status filtering retain explicit selections. Status labels are Portuguese:
**Por executar**, **Na fila**, **Em espera**, **Em execução**, **Aprovado**,
**Falhou**, **Bloqueado**. Running requires a live durable Worker lease, rather
than merely having queued a run; terminal tasks and missing retained runs must
not leave a stale running indicator. Failed runs expose their actionable reason.
A test card states its access — **Público**, or the profile it uses,
marked *herdado* when inherited from its prerequisites — its category and
priority, the prerequisite chain (`depende de: A → B`), whether a valid session
is stored, and whether configuration is pending; its execution strategy
(pre-conditions, steps with expected outcomes, expected result, test data and,
for operator-requested tests, the original request) is a collapsed disclosure.
**Novo** opens an application-owned composer (never a native dialog) where the
operator describes a test and may pin an environment; a failed submission keeps
the draft. In-flight, failed and finished design requests stay visible above the
catalog until dismissed. A public test needs only its environment URL, so the
configuration tab MUST allow saving a URL independently of any profile. Each
environment also has **Notas para o GPT** (reference data such as identifiers
of existing records) with a visible warning that they are sent to GPT and must
never contain passwords or tokens. It also
lists the environment's stored sessions (valid or out of date) with **Limpar
sessões**; session contents are never shown.

Synchronization activity MUST come from its exact durable `UI_TEST_DISCOVER`
task, rather than interpreting `sync_status=syncing` as active GPT analysis.
`GET /api/sessions/{id}/ui-testing` adds a response-only `sync_activity` with
`state=queued|waiting|running`, the canonical Worker number when running,
and a retry deadline/reason when waiting. Running requires a live lease;
pending, leased and expired-owner tasks remain queued. This projection is not
persisted or included in GPT context and never exposes the task payload.
The catalog and empty state name the queue, wait or active Worker; existing
automation-hold controls explain discovery suspension separately. While the
activity is unavailable, the UI reports that it is checking synchronization
instead of claiming that GPT is analyzing the project. Terminal errors retain
the existing retry action. Existing `sync_status` values remain compatible.

Below the header, UI Lab shows the durable automation holds (see
`adr/ADR-0093`): a status row with **Suspender testes UI** / **Retomar testes
UI** (the `UI_TEST_*` task holds: all projects, the queue is kept and no
attempt is charged). A partial hold MUST name whether discovery or execution
is suspended and offer **Retomar testes UI** to release both task types; it MUST
NOT say active while either is held. Provider cooldowns remain separate from
manual suspension. The panel also shows, while the
Desktop has detected the account file-upload limit, an alert naming when the
single probe upload will run, with **Libertar limite** for use after switching
the ChatGPT account. Both are themed application controls, never native
dialogs.

The **Documentação** tab opens on **Manual por ambiente**: one user manual per
environment with an index and every guide of that environment, grouped by
category in reading order (first-use flows first; within a group a prerequisite
before what depends on it), captures rendered inline from that run's assets,
with a bounded reading width and a theme-aware index. Environment selection
uses the shared workbench tabs; individual guides have searchable navigation
beside the reader when the container has room, and above it in narrow drawers.
Polling an unchanged guide MUST preserve the chosen format. Configuration
separates URL, non-secret notes, credential profiles and saved sessions, with
field labels and readable controls; a successful credential save clears the
local secret draft and a rejected save retains it. The manual retains
a marker on guides whose last run did not pass. **Guias individuais** shows
each guide as **HTML interativo** (the engine-rendered page in a frame
sandboxed to `allow-scripts`), **PDF** and **Markdown**, opening on the richest
format the guide has; formats a guide lacks are disabled. Every format offers
**Expandir** (an application dialog, closed by Escape, never a native window)
and **Abrir no navegador** (the Wharnex-owned browser). Every guide follows the
same sections — Para que serve, Quem pode usar, Antes de começar, Passo a passo
(with the capture of each step), Resultado esperado, Erros comuns e soluções,
Funcionalidades relacionadas — so guides read as one manual. A structured guide
(`adr/ADR-0094`) shows each step's capture cropped to the part that matters,
with numbered markers on the real controls and their legend, in varied step
compositions under the guide's chosen accent and cover.

The standalone **Instâncias dos navegadores** monitor has tabs **Instâncias** and **Links GPT**. The latter lists durable created chats by their recorded titles, including Supervisor and Worker conversations. Selecting a row follows its resident browser if present; otherwise it opens a temporary human-only viewer for that exact chat. Both paths show instance-style details and a list of exchanged request/response bundles as the final section. The bundle explorer takes foreground priority: the native browser view is released before the explorer opens, and the explorer follows the selected interface theme.

## Canonical tabs

All tab surfaces MUST follow [the Tabs SoT](TABS.md), with the Version Control
workbench as the visual reference. This applies to panel, nested, resource and
detached-window tabs; it is not limited to the Git panel. Terminal instances, open
chat conversations and linked projects retain their original resource appearance
as explicitly defined exceptions in `TABS.md`.

## Per-type task policies (see `adr/ADR-0093`)

The Policies tab of the Agents drawer and of the browser monitor opens with
**Políticas por tipo de tarefa**. Every browser task type the backend
catalog reports is listed under its category: Conversa, Orquestração, Testes
UI, Utilitários, Manutenção de chats and Títulos. A type that no category
names appears under **Outros**, so nothing is hidden.

Each category is a collapsible card. Its header shows the category name (the
description is its tooltip), colored state dots with counts, and icon-only
actions to suspend or resume the whole category. Each row shows:

- a colored state dot: **Ativo** green, **Suspenso** amber, **Cooldown** sky
  and pulsing, with the state as the dot's accessible name;
- the type's label; its code appears on hover;
- its pool, and a file icon when it sends files;
- when not active, one short line saying why and until when, for example
  "Manual · retoma às 14:30", "Por omissão · até retomar" or "Rate limit ·
  até 10:05".

Actions are icon-only (pause/play), each with a tooltip and an accessible
name.

Suspending opens an inline chooser for how the suspension ends:

- **Manual**: until it is resumed;
- **Automática**: after 15 min, 1 h, 4 h, 24 h or a custom number of
  minutes, up to 7 days.

An invalid duration cannot be confirmed. Resuming a cooldown is confirmed:
with a themed dialog in the drawer, and inline in the monitor, where a modal
would open underneath the native browser view. Compact controls MUST NOT
inherit the legacy global button sizing.

The state shown is the backend's, never inferred by the surface. The
whole-pool **Suspender Workers** control remains below as a separate,
explicitly labelled switch.

## Launcher splash output

The native "A montar o teu espaço" splash MUST show live startup output from
both stdout and stderr in readable monospace text. It starts collapsed, showing
only the most recent captured line, updated live. Expanding reveals the complete
history of the current startup, including its first lines. Older lines MUST NOT
be dropped by row-count or file-size snapshots. The private redacted startup
journal is append-only, read incrementally and removed with the splash. Nested
startup capture suppression MUST be scoped to that exact journal, so an inherited
capture marker cannot suppress a different splash or a build's test journal.
Per-line redaction/bounds and bounded read/render batches remain mandatory. Both actions MUST resize the native window
to its content and
retain its dragged position. The header/title remain native drag regions while
the output controls remain interactive. Stream names MUST NOT appear as row/header
labels; stderr rows are distinguished by a red background.

The panel follows new output unless the user scrolls back and never interprets
output as markup. An icon-only copy action immediately before the expand/collapse
icon copies all currently captured, redacted output through the main process, also while collapsed. The renderer sends
only a copy intent and cannot supply arbitrary clipboard text. Failed startup
keeps the diagnostic splash available until the user closes it. Logging/display
faults MUST NOT change command exit codes or prevent startup. Credentials are
redacted before display; historical launcher logs are not replayed.

## Independent IDE utilities (operator request, 2026-10-16)

Terminal, Problemas and Saída de execução have separate activity launchers.
The utility host has no permanent collapsed strip. Hiding it preserves the
mounted PTYs; closing an instance remains explicit. Each tool remembers its
bottom/right docking preference and dimensions per project. Code problems
come from local Monaco diagnostics; runtime incidents remain in Erros de
execução and execution evidence remains in Saída de execução. Utility layout
never changes command execution, permission or transport contracts.

Document context actions target the clicked document in its owning editor
surface. Batch closes skip pinned documents and first resolve all dirty
candidates through one Save / Discard / Cancel decision; cancellation and
save failure leave the batch open. Closed-document history is bounded and
local to that editor. Pinning persists per project; preview rendering is
independent of pinning and never discards an edited document implicitly.

## Window close confirmation

Closing a Wharnex window asks for confirmation **only when it is the last regular window** (`services/desktop/window/lifecycle/last-window.mjs`). Any other regular window closes directly, without a modal. Transient surfaces (browser monitor, detached panels) never ask and never count as a remaining window. The single confirmation is the themed renderer modal with the background / close / close-all choices. Running terminal processes are reported in that same modal as an opt-in checkbox ("encerrar também", unchecked by default): terminals live in the durable terminal daemon and return on reopen, so they end only when ticked and never on "background". No second confirmation follows; the native dialog stays only as the fallback for a renderer that never acknowledged it.

### Composer prompt history (2026-12-02)

Two distinct consecutive Up presses within 700 ms start history navigation only
when the caret is on the first visual line, with no selection, modifier or IME
composition. Key repeat does not arm navigation. Further Up presses recall older
human prompts; Down on the last visual line advances through newer prompts and
restores the original draft, caret, attachments and adjustment context. Directive
suggestions retain keyboard priority. Recall never submits a message.

History is scoped to the project and conversation. Each recalled prompt includes
its attachments; missing bytes report an error and preserve the existing draft.
A bounded in-memory cache keeps File objects for recent submissions; persisted
chat attachment references restore files after reload. CLI submissions preserve
the original prompt plus durable attachment metadata. Late reads cannot overwrite
edits, newer navigation, another chat or a disposed composer. No styling surface
is changed by the history hook.

### CLI interaction and auxiliary panes (2026-12-02)

Codex and Claude chats expose an explicit question-response control, native
selection keys and a direct text reply field, preserving the ordinary composer
draft. The composer indicator is the only persistent question control; the reply
controls appear below the terminal, next to the composer, only when opened.
Codex opens queued questions with Shift+Left; Claude focuses its question.
Replies, Enter and Escape remain explicit human PTY actions. Native names update
the local conversation tab only after the owning session identity is resolved.

The auxiliary Chat/Terminal/Both tabs are replaced by independent pane disclosure.
Users can fold either or both panes, open both side by side, resize their widths
and resize the shared height by pointer or keyboard. The draft and existing PTY
remain mounted while folded. New Codex/Claude chats start with both panes open;
restored chats retain their own disclosure. Layout is remembered per
project/window/session, migrating existing project preferences, with a
small gap above the pane headers. The composer footer uses the same disclosure
state as its containing panel. All new controls use existing workbench buttons
and Tailwind; these are pane headers, not a replacement tab implementation.

The context-used indicator offers explicit native compaction while idle. Account
quota meters refresh together with the account drawer, distinguish live readings
from approximate historical fallback and show observation time. File attachments,
including clipboard text files, stay attachments on native CLI submission rather
than becoming inline prompt content. See ADR-0100 for the scoped native boundaries.

CLI auxiliary panes float within outer gutters, using one rounded surface and a
subtle shadow per pane. The chat header is compact (24px); the composer has no
nested card border or shadow. The width divider is transparent with a visible
drag handle. A folded pane occupies only a 28px square launcher, aligned to the
top without a full-height background rail. When both panes are folded, separate
icon-and-label buttons identify Chat and Terminal with spacing between them.
Existing draft and PTY children remain mounted in every disclosure state.
A new human chat inherits the last used engine, including a restored/selected
chat; transient mismatched chat/session ownership cannot overwrite that choice.
The terminal's pane fold action lives in its existing resource-tab
action strip. The terminal does not acquire a second title bar. Styling is scoped
to the CLI container using Tailwind; the reusable TerminalWorkspace retains its
legacy layout outside this caller (explicit incremental migration boundary).

Composer meter actions retain their natural label width; icon-only toolbar sizing
MUST NOT apply to a meter containing a numeric context value. Quota/context
readouts and adjacent question/pause/send actions remain non-overlapping.

### Permanent CLI account-session sharing (ADR-0102)

The accounts panel exposes Importar sessão and, in an authenticated account's
details, Exportar sessão. A local dialog requests an ephemeral file password
(export requires matching confirmation); it is distinct from the provider's login
password. Desktop owns file selection and returns only a summary/new profile id.
Imports ask for a display label, create a new profile and never switch a running
chat. The UI identifies this as permanent access with no expiry/token cap.
Temporary enforceable delegation is not offered as an offline credential copy.

### Native CLI subagent monitor (ADR-0103)

Codex and Claude composers expose a subagent icon with the count of confirmed
working descendants of their exact native session. Clicking opens a status list;
selecting an agent opens a read-only live transcript with task/message/tool rows,
agent switching, optional tool detail disclosure and an explicit follow control.
The viewer preserves drafts and terminal state, traps keyboard focus, closes on
Escape and restores focus. Unknown, stopped, completed and failed states are
separate; a stale/unavailable reading must not masquerade as a live zero/count.
Only user-visible native records are shown, with truncation and unavailable-state
messages. No private reasoning or arbitrary-file reader is introduced.

### Human-only terminal command history

Wharnex programmatic terminal launches/setup use one explicitly marked, leading-
space shell entry. A new shell is still in canonical input mode while it sources
its rc file, and the kernel keeps at most 4096 bytes of one input line there: the
excess is dropped but Enter still arrives, leaving a truncated command at the
continuation prompt. A runtime entry whose single-line frame would exceed 2048
bytes MUST therefore be typed as the same marked entry framed as a quoted
here-document of short base64 lines (a CLI launch with an embedded quota
collector or transferred prompt is one). Managed Bash/Zsh initialization excludes that origin from
native/project/Wharnex history, including multi-line runtime scripts. Native
recall and scope shortcuts also filter recognized historical launch markers;
ordinary manually typed CLI commands remain available. Raw keyboard input is
unchanged. Existing durable shells acquire the updated initialization only when
explicitly reopened; rebuilding Desktop does not interrupt them to install it.

### CLI task tracking and completion review (ADR-0104)

Codex/Claude composers display task progress and a popover of current task states.
Composer requests include an exact Wharnex JSON registry path and instructions to
maintain it, independent of optional native planning tools. An empty registry
preserves tasks captured from the current native cycle; a nonempty valid registry
takes precedence. Missing/invalid data and unfinished tasks after a final response
are visible. Incremental requests
preserve unfinished tasks; the first request after confirmed completion creates a
new empty cycle before stdin dispatch, with rollback on a failed send.

The CLI terminal exposes its native completion summary and an explicit Git review
with current pending file diffs and exact initial/current HEAD comparisons,
including already committed work. Pre-existing/concurrent work, missing initial
references and truncation are labelled. Native lifecycle events supplement live
terminal signals for the green chat indicator, including resident hidden chats;
assistant prose never determines completion. A compact CLI header notice expires
after three minutes from native completion. The Git review remains in the header
for the completed response. The assistant launcher and navigation icon show
working and confirmed completion states while the conversation is hidden, with
static indicators when reduced motion is enabled. Extra composer indicators scroll
within their available width while the send control remains visible.

Codex recovery requires its exact native session UUID, even without the saved
resume-required flag. It never resumes the latest account conversation or starts a
new conversation after failed recovery. Missing identity stops visibly; native
writer ownership is checked before any resume. An exact live writer in the selected
profile/project is reattached automatically only when the checkout-owned terminal
daemon confirms its registered parent shell. This restores an inaccessible original
PTY even if the chat lost its terminal ID. External or ambiguous owners and an
unavailable/older daemon stop recovery visibly, without another launch, lock
removal, forced takeover or fork. An exact successful attachment is retained even
when the renderer cached an older daemon generation.

Native title synchronization keeps polling an exact session when its name is not
yet generated. Existing connected Codex PTYs may resolve a unique native rollout
identity without an OSC UUID; fresh launches cannot adopt another process through
that recovery path. Claude title metadata and the Codex native name index are
scanned with bounded file/line limits, including the middle of long files. Claude assistant/user
records remain excluded; Codex names must match the exact session identity.

### CLI names and reboot recovery (2026-12-02)

Account display names use the machine's Wharnex label registry, with existing
browser names migrated when available. The accounts drawer and composer subscribe
to the same cache and reflect renames together. A failed name write keeps the name
dialog open with its error. CLI credentials are not a source of display names.

A Codex chat stores the CLI's confirmed native UUID rather than an invented one.
After reboot, recovery checks that UUID before launching. Legacy unconfirmed chats
recover by unique native name only; otherwise the UI preserves the chat and offers
“Escolher sessão guardada”, listing native conversations from that profile/project.
Only the human's selection associates a different UUID, which is verified before
resume. A missing session is an actionable local recovery state, never a new chat.

CLI account-list operations remain usable while a new preload is attached to an
older Desktop process: missing profile IPC handlers temporarily retain the local
label cache rather than displaying a low-level IPC failure. Real persistence
failures remain visible. Usage-limit banners, pause/resume actions and automatic
resume belong to the chat's selected engine/account, with fresh live allowance
winning over limit text replayed from transferred conversation history.

Restarting Desktop from a human CLI terminal must preserve the existing durable
terminal service. The Desktop-owned Git bridge explicitly disables its optional
PTY listener instead of inheriting the daemon socket from the launching shell.

The accounts drawer exposes a “Conta predefinida” select per CLI engine. Its
selection applies to new chats and engine changes; it does not switch existing
conversations or copy credentials. Named profile removal must survive automatic
refresh and application restart, and failures remain visible on that account row.
A removed preferred profile resets the preference to the native default profile.

Account-card actions use shared workbench buttons in aligned two-column grids.
Management actions have equal heights and visible surfaces; the active-account
state is a highlighted status instead of a faint disabled button. Sign-out and
removal sit in a separate lower row and preserve explicit inline confirmation.

### CLI composer configuration (2026-12-03)

The composer groups account, model and reasoning effort in one configuration
popup. These choices remain a local draft until **Aplicar** commits them together,
closing/relaunching the chat's CLI only once. Closing the popup discards the draft;
failed application preserves the choices and shows the error. Permission remains
an explicit, visible host-access control. Creating a profile does not switch the
chat until the draft is applied.

A Claude terminal opening reserves a session UUID but does not prove native
conversation history exists. Before restarting or transferring an unconfirmed
Claude conversation, inspect native session metadata: without history, relaunch
with the reserved session UUID and the selected settings, without resume or
history transfer. Once confirmed, preserve the native conversation on restart.


CLI composer status controls occupy one line. When the measured space shrinks,
keep the account quota or consumption first, then prompt cache, then context
usage, followed by the remaining actions. Move controls from the end into the
three-dot **Mais controlos da CLI** popover, preserving their actions and values.
When the composer is narrow, its action controls may sit above the status line.
The send button remains anchored at the right of the composer.

### Account navigation and operational panel selection (2026-12-05)
Accounts opens with a bounded profile list on the left for the selected CLI engine.
Selecting a profile keeps that list visible and presents consumption, login and
management actions on the right. Narrow canvases use All accounts to return to the
list. Details are never expanded for every profile at once. Account creation opens
the created profile and preserves its login flow. Switching engine clears selection.
Clicking the selected Terminal, Problems or Run output tab collapses an expanded
bottom panel; clicking again reopens it without remounting terminals. Programmatic
requests still select and expand their destination.

### Explorer file management and native desktop files (2026-12-05)
The project Explorer supports Ctrl/Cmd-click and Shift-click selection, Ctrl/Cmd+A,
Copy, Cut and Paste. Selecting a folder and a descendant operates on the folder
once. Cut changes no file until Paste; each completed move is removed from the
pending cut selection, preserving remaining items on a partial failure. Copies
receive a distinct name on collision and never replace existing paths. F2 follows
the focused row. Rename keeps the dialog and entered name on server failure.
In Electron, explicit Copy/Cut writes native file references to the OS clipboard,
not path text; Linux includes GNOME/KDE move markers. Pasting in another app is
subject to that app's file-paste support. Web-only mode offers internal clipboard
operations and says that native file clipboard support requires Desktop.
Show in system file manager is available from Explorer and document-tab menus.
These native capabilities accept bounded relative paths only in a project owned
by the requesting trusted window, rejecting traversal, symlinks and special files;
they never accept renderer-supplied MIME payloads or execute application content.

### Small project chooser (2026-12-05 operator revision)
The native project chooser is fixed at 720 × 520, independent of saved workspace
geometry, with resizing/maximization/fullscreen disabled. Its 40px titlebar shows
only product identity and native minimize/close controls, without workspace
menus, notifications or runtime actions. Recent projects, create and clone are
mutually exclusive content views in the same bounded area. Long lists and forms
scroll internally. Theme and global settings remain accessible at the bottom.
Startup and closing the last project in a workspace use this same chooser.
Startup reopens each saved workspace with its placement and project bindings;
stale chooser ids are never restored, and at most one chooser is open at a time:
empty workspaces that fall back to the chooser share the existing one.
When a workspace opens a different project, the confirmation offers replacing
the current window, keeping it open beside the new window, or canceling. A new
workspace shows its own loading canvas while project bindings are restored.
Opening a project focuses or opens its owner and closes the chooser on success.
Closing a maximized workspace preserves that placement for a later opening.

### Branch directory and bounded CLI review (2026-12-05)
Branches use a searchable list with All/Local/Remote filters, current-checkout
identity, divergence counts and local/remote counterpart indicators. A branch
without an upstream must not be described as up to date. Existing create, switch,
delete, fetch/pull/push, merge and release flows retain their execution and review
boundaries. Creation and merge controls use the same themed field primitives.
CLI completion identifies a finished response and explicitly reports pending
tasks, rather than claiming all work is complete. Review changes opens one
fixed-size dialog, at most 920 × 600 and always within the viewport. Summary and
Changes have separate internally scrolling views. Worktree file diffs and commit
comparisons replace the dialog body without changing window size or opening a
larger nested modal. Pre-existing dirty files, missing baselines, truncated
content and possible concurrent edits remain disclosed.

### CLI viewport and assistant resizing (2026-12-05)

The CLI inspector occupies only its terminal grid row; it MUST NOT span the
composer row or render output behind the message area. The separator between
the CLI and the compact assistant composer supports pointer dragging and arrow
keys, Home and End. Composer height is bounded by the measured workspace,
reserving a usable terminal viewport and reacting when the window shrinks.
Resizing does not recreate the terminal or discard the message draft.

### Shared assistant across project tools (2026-12-05)
The editor companion is available alongside all project tool destinations, including
Git, Docker, Accounts, Library, Knowledge, Database, UI Lab and Tasks. The same
resident AgentWorkspace, conversation selection, composer draft and owned CLI
terminal follow the operator; opening a tool or hiding/showing the assistant must
not create a second chat, terminal or active navigation destination. The Assistant
menu still opens the full conversation workspace. Focus/zen and explicit split
layouts preserve their existing behavior. Wide tool canvases reserve a right-side
conversation column; narrow canvases expose the same conversation as a bounded
overlay inside the content area, excluding navigation and the bottom utility bar.
Native browser engines remain suspended in the companion, matching editor mode;
Codex/Claude retain their existing terminal stream and prompt submission path.

### Accounts two-pane browser (2026-12-05 operator refinement)
Accounts keeps a fixed-width profile list on the left and the selected profile's
details on the right. Add/import/refresh and search belong to the list. Remaining
versus used controls belong to the selected details, and global account priorities
remain under Account preferences in the list footer. Selection highlights the
profile without duplicating its editor in the list. On narrow canvases, selecting
a profile opens the details in the same space with All accounts to return.

### Assistant width and destination controls (2026-12-05)

The compact assistant has a draggable left border for horizontal resizing in the
Editor and all tool canvases. Left/Right arrows and Home/End adjust its width;
the chosen width is remembered and constrained to the available canvas without
recreating the conversation or terminal. The terminal remains separate from the
composer and retains the viewport clipping fix.

Tool destinations omit their separate title strip. Existing actions and panel
options move into the component's first tab row. Tools without tabs retain a
compact action group inside their content. Project explorer retains its existing
header. Headings remain available to assistive technology.

### Embedded project alignment (2026-12-05)

The Electron shell owns its outer frame. Embedded project workspaces add no
second root inset, so the navigation edge aligns with the outer brand column
at both 224px expanded and 48px collapsed. Standalone browser workspaces retain
their existing frame. Native window controls and drag regions are unchanged.

### Compact close decisions and project-home transfer (2026-12-05)

Project/process and last-window close confirmations share a bounded 360px
compact frame, grouped radio choices and one action footer. Process decisions
are unchanged: background preserves the terminal; termination is explicit.
Cancel, Escape, busy states, errors and focus containment remain available.
The last-window-only rule is unchanged.

Recent-project opening delegates to the same project-home transfer as folder,
create and clone. Once a project window opens or an existing owner is focused,
the chooser closes. Failed opening keeps it available with the error.

### Tasks and Knowledge toolbar alignment (2026-12-05)

Tasks groups operational counts with search/source filters in one compact,
wrapping toolbar. Tabs and list share 12px horizontal insets; managed tab rows
must not apply their tab-strip padding a second time to the outer action row.
Knowledge places refresh and panel options beside its summary in the same row.
Once a component exposes an inline action slot, the fallback header is hidden
both semantically and with an explicit display override, leaving no empty band.

### WHX conversation presentation (2026-12-06)

WHX uses a readable centred transcript and composer with a shared 840px maximum
measure. User prompts use a restrained rounded surface; assistant prose is open
rather than boxed. Operational notices stay compact and expandable. Message
copy, long-content expansion, approval, recovery, interviews, attachments and
reference actions retain their existing handlers. The composer uses a neutral
theme surface without the large project watermark; the typing identity remains.

This is a named styling exception for an engine-specific incremental migration:
WHX presentation is scoped to data-whx-chat using Tailwind. Shared legacy message
and composer rules remain because CLI and manual surfaces still own them; this
change does not alter those engines, their terminal geometry or native output.

### WHX Files, Plan and Execution (2026-12-06)

WHX resource tabs use compact, theme-aware surfaces and consistent spacing.
Files starts in list/table mode, retaining cards, search, sorting, previews,
downloads, library save and @chat reuse; protocol bundles are a labelled disclosure.
Plan keeps execution consent, policy impact and recovery visible, while ordinary
dependency/tool details collapse behind a summary. Host-impact tools start open.
Plan shows the current decision before its collapsible history/export section.
Execution initially collapses older completed command logs; the latest, live and
failed command output remains open. Expand all/Collapse all gives direct access to every log.
History/export, exact argv, stdout/stderr and all execution controls remain.
The shared legacy styling is retained for other engines; the WHX resource
presentation is a named, scoped Tailwind migration exception.

## Task completion sound — 2026-12-07

New completed Wharnex tasks and native Codex/Claude response completions play
one quiet, brief two-note chime, including resident background chats. Repeated
observations, historical hydration and opening a completed chat do not replay
the sound. Local synthesis releases its audio context after playback and never
blocks completion. Native completion banners are silent to avoid a second OS
sound; restart-pending completions share the same chime. Audio unavailability
or browser autoplay restrictions must not affect task processing.
