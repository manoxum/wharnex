# ADR-0100 — Chat engines: whx, Manual, Codex CLI and Claude Code CLI

Status: Accepted by explicit operator request, 2026-12-01. Supersedes ADR-0097
and ADR-0098 and replaces the "Codex Native exception" of `AGENTS.md`.

## Context

A chat selected its behaviour through two independent fields: the engine
(`chatgpt` | `codex`, in the chat's `extra`) and the legacy
`chat_transport_mode` (`scraper` | `manual`). Codex ran as a native
`codex app-server` agent with its own ledger, steering, recovery and a side
panel next to the chat. The two fields hid one real choice and the native Codex
runtime duplicated what the Codex CLI already does.

## Decision

A chat has exactly one **engine**:

| Engine | Behaviour |
|---|---|
| `whx` | Today's "ChatGPT Scraper": Wharnex protocol planner over the Supervisor/Worker pools, with every existing invariant (bundle-only, Policy Engine, sandbox, Apply). Default. |
| `manual` | Same planner contract as `whx`, but every interaction with the ChatGPT conversation is performed by the human. Wharnex only prepares the prompt to paste and captures bundle downloads, which still pass the normal strict bundle validator. |
| `codex` | The Codex **CLI** (`codex`) runs in an interactive terminal rendered inside the chat. The chat composer stays and forwards the typed prompt to that CLI. |
| `claude` | The Claude Code **CLI** (`claude`), same surface and rules as `codex`. |

`whx` and `manual` are the two values of the existing session transport mode
(`chat_transport_mode`, `scraper`/`manual`); only the CLI engines are stored on
the chat (`engine`). The effective engine is resolved from both, so no data
migration is needed: existing chats are `whx` (or `manual` when their transport
is manual) and chats that stored `engine=codex` stay `codex`. Choosing `whx` or
`manual` sets the transport mode; choosing a CLI engine stores it on the chat.

### CLI engines (`codex`, `claude`)

- The CLI runs in a Host PTY owned by the durable terminal daemon (ADR-0052,
  ADR-0073), one per chat, reconnected by stable terminal id. The daemon is a
  host process under the Wharnex user, so the CLI must be on its `PATH`. A new
  PTY is launched by typing the CLI command into the shell; a reconnect to an
  existing PTY never relaunches it.
- It is an explicit human terminal surface, not a planner. It MUST NOT be
  reachable from model plans, Agent automation or generic IPC, and it MUST NOT
  be routed through bundles, Policy plans, sandbox copies, automatic repair or
  Apply. Results are never reported as Wharnex-verified or Applied.
- Sending from the composer writes the user's text to the PTY stdin and presses
  Enter, as if typed (bracketed paste for multi-line text). Project file
  references become quoted absolute paths in the prompt; attachments follow the
  native paste contract below. Input is bounded and session-scoped; raw PTY
  output stays ephemeral and is not persisted.
- Permission level is the CLI's own and maps to launch options: Codex
  `--sandbox/--ask-for-approval`, `--dangerously-bypass-approvals-and-sandbox`
  (Full access); Claude Code `--permission-mode default|acceptEdits`,
  `--dangerously-skip-permissions` (Full access). The UI MUST identify host-level
  access. Model and effort are chosen inside the CLI. Wharnex answers no CLI
  prompt on the user's behalf.
- **Multiple accounts**, for both CLIs: named profiles per engine (up to eight),
  each with an isolated runtime-owned home directory selected at launch through
  the CLI's own variable (`CODEX_HOME`, `CLAUDE_CONFIG_DIR`) under
  `~/.wharnex/<cli>/<account>`. Login happens inside the CLI. Wharnex stores only
  profile labels and never reads, copies, logs or exposes credentials. Changing
  account or engine starts a new terminal; a running terminal is never moved.
- The Desktop-side native runtime is removed: `codex app-server` bridge, native
  ledger, steering, recovery, interactive question/approval IPC, the side panel
  and its completion notifications.

### CLI surface and icons

For a CLI engine the terminal owns the full-width Agent area above the chat
composer, which is docked beneath it and never covers CLI output; every interaction goes through the composer. If a
send finds the PTY gone, the terminal is resumed and the operator is asked to
resend. Wharnex's own agents (`whx`, Manual) and the CLI agents use different icon
families: Codex and Claude Code use their recognisable product logomarks,
Wharnex agents are free glyphs, and the accounts drawer uses its own
terminal-agent icon. Composer choices use themed, keyboard-accessible menus with
icons, concise descriptions and a selected indicator. The paused CLI's resume
action is an icon button with an accessible name and tooltip.

Visited CLI chats keep their emulator and output subscription mounted while
another chat or Inspector tab is visible. A bounded raw PTY replay cannot
reconstruct a TUI's already-painted screen after enough incremental updates.
Hidden terminals retain their last nonzero geometry and never claim focus;
returning to them fits and repaints the existing screen. Closing the chat,
changing its engine/account or leaving the owning project releases its local
renderer; the durable Host PTY lifecycle remains unchanged. This screen state is
ephemeral and never enters audit history or persisted chat metadata.
Codex launches and resumes with `--no-alt-screen` to preserve terminal scrollback.
The CLI canvas fills its allocated height, supports pointer focus and selection,
and retains xterm's scrollback and scrollbar; an older generic terminal height
cap must not clip this surface. The composer can be explicitly folded to its
action footer and expanded again without discarding draft text, attachments or
the expanded height. Folding never unmounts the editor or changes CLI authority.
The lower CLI area offers Chat, Terminal and simultaneous Chat/Terminal views
through shared workbench tabs. Opening the auxiliary Host terminal is an explicit
human gesture; switching views preserves the composer and terminal. A horizontal
separator adjusts the auxiliary terminal height by pointer or arrow keys, within
viewport bounds. Composer actions stay on one line, with horizontal scrolling for
configuration controls when space is limited.

The implementation extracts composer sizing/disclosure into `composer/frame`
and chat/session binding into `inspector/engine`, while CLI launch and submission
live in their named engine subdomains. The remaining transcript orchestration
in legacy `ChatPanel.tsx` and plan rendering in legacy `Inspector.tsx` remain
follow-up extraction debt; this change does not rewrite those unrelated concerns.
New menu and disclosure styling uses Tailwind and the existing theme tokens.
The shared composer scroll/resize cascade and third-party xterm DOM retain their
existing selectors as scoped styling exceptions; migrating those shared surfaces
would widen this change. No legacy CSS rules are added.

### Context transfer and transcript compatibility

Each engine records its work in its own shape: Wharnex chat items (`whx`, Manual) and the CLIs' own
session files (Claude Code `projects/<cwd>/<session>.jsonl`, Codex `sessions/**/rollout-*.jsonl`). A
compatibility layer adapts every shape into one engine-neutral transcript (user, assistant, tool call
with the files it names, tool result): `services/backend/internal/clitranscript` reads and normalises
the CLI files behind `GET /api/sessions/{id}/cli-transcript` (a plain account and session id, a
bounded number of bounded turns, injected environment context dropped), and the frontend adapts chat
items into the same entries (`lib/engine/transcript.ts`). A transfer opens with a summary of the
problem (initial objective, latest request, last assistant state, files touched, commands run) and
then lists the recent turns of the chat record and of the leaving CLI's session, without repeating
prompts Wharnex already recorded. The transcript is read before the old terminal closes. A CLI
receives a long context as a file (`context-handoff.md` through the attachment endpoint) because its
first prompt travels on the launch command line; `whx` and Manual receive a bounded inline text. Codex
fresh sessions obtain their native UUID through the bounded metadata boundary, since Codex
offers no way to pin the session id at launch. Codex recovery MUST use that exact UUID,
including when the persisted resume-required flag is missing. It MUST NOT use `--last`
or fall back to a new session after a failed resume: another chat or retained daemon
writer may own the latest conversation. Missing identity stops recovery visibly without exiting the human shell, so it cannot
trigger another automatic PTY recovery.
Wharnex MUST NOT remove native writer locks, kill another owner, force takeover or
create a fork automatically. Recovery MUST first locate an exact live native writer
in the selected project/profile and ask the checkout-owned terminal daemon for its
registered parent shell. This lookup also precedes recovery after a PTY expires,
the human resume/retry action, and recovery with a selected native session. A
settings/update restart remains intentional and uses its existing restart path.
Settings record an additive `cliRestartRequest` matching their `cliRecoverRequest`;
only that matching request skips owner discovery. Other recovery requests, including
failed composer delivery and usage-limit resume, always check ownership. Legacy
records without this marker keep the safe recovery default; no migration is needed.
A unique match is reattached without relaunch, including
when the renderer lost or replaced its PTY ID. An external/ambiguous writer or an
unavailable/older daemon fails visibly without a second resume. Only an absent
writer permits exact-UUID resume. This metadata-only lookup reads no credentials,
process arguments/environment or terminal prose and cannot execute or close a PTY.
The lookup is additive and requires no database/history migration. A known PTY ID remains usable through ordinary attachment even if the lookup
is unavailable; lookup failure never discards or relaunches it. An old daemon
rejects owner discovery safely; rollout MUST defer daemon replacement until its live terminals
are intentionally closed. Updating frontend/Desktop alone never retires the daemon.

### Run state in the composer: pause, usage limit, cache and context

- **Pause/resume.** The composer of a CLI chat has a Pausar control that sends Escape to the CLI's PTY
  (both CLIs treat it as "stop this turn") and records `cliHold: paused`; Retomar asks the CLI to carry
  on. A new prompt from the operator clears the hold.
- **Usage limit.** The terminal output is scanned (`lib/engine/usageLimit.ts`) for the CLIs' limit
  notices, ignoring the replayed history just after a connect. A hit records `cliHold: limit` with the
  reset instant when the CLI states one, and the composer shows a banner with "Retomar agora" and a
  per-chat "Retomar automaticamente" option (`cliAutoResume`). Automatic resume fires at the reset
  instant plus one minute, or every 20 minutes when no instant was given, and only while Wharnex is open.
  A CLI redraws its transcript, so a notice reappears long after it was printed. The chat keeps the last
  notice and the first reading of its reset instant (`cliLimitNotice`, outliving the hold): the same line
  read again keeps that instant, and once it has passed the line is history and raises no hold. A notice
  whose reset already passed never raises one. Live allowance evidence that releases a hold may be as
  old as the source's own cadence allows: 30 s for Codex, 90 s for Claude's once-a-minute status line.
  Terminal text can only raise a hold; the account's own numbers decide whether it stands. A conversation
  may merely quote a limit message (a chat about limits, a log, a diff), so a notice is not believed while
  a numeric reading from the last ten minutes shows allowance left in every open window, and a standing
  hold is released by any reading taken after it began that shows allowance left (Codex live read, or
  Claude's dated status-line record). Only readings taken before the hold, or exhausted windows, keep it.
- **Prompt-cache countdown and context usage.** `GET /api/sessions/{id}/cli-usage` reads the tail of the
  CLI's session file: Claude Code's last `usage` (context = input + cache read + cache creation;
  window 200k, or 1M once a session has gone past 200k) and Codex's `token_count` (last input,
  `model_context_window`, account allowance). Native CLIs manage caching; Wharnex never sends
  keepalive prompts, overrides cache settings, or promises a provider-side cache hit.
  Claude shows an **estimated** countdown only when cache activity and a recorded write bucket
  establish the TTL (1 h or 5 min). Mixed write buckets use the shorter lifetime; a read-only
  response may inherit the last write TTL in the bounded tail, but never across a model change or
  an uncached response. Missing TTL evidence shows reuse without inventing a countdown.
  Codex shows cached tokens as a percentage of the last request's input, with no expiry claim.
  Its cache badge waits for a native session ID; usage reads with an explicit ID must match that
  exact session and project, never silently fall back to another conversation.
  A zero-hit response and unavailable data have distinct labels. The cache indicator is present
  before the first response, updates locally, and refreshes the snapshot every 5-15 s.
  Returning to the visible window refreshes usage immediately; overlapping reads are coalesced,
  and late responses from a previously selected session or profile cannot replace current usage.
  These are additive display changes to the existing usage contract; no credential access,
  persisted-data migration, CLI flags or session launch changes are required.

Cache behavior follows the native clients: [Claude Code prompt caching](https://code.claude.com/docs/en/prompt-caching)
and [Codex agent-loop caching](https://openai.com/index/unrolling-the-codex-agent-loop/).

### Copying a previewed attachment

The attachment preview window offers human copy actions to the system clipboard: **Copiar imagem**
(image attachments; pixels, PNG/JPEG natively and any other browser-decodable image re-encoded as PNG in the
renderer) and **Copiar ficheiro** (a file reference, pasteable in a file manager or chat app). In Desktop the
renderer sends the bytes to narrow IPC operations (`wharnex:clipboard:write-image`,
`wharnex:clipboard:write-attachment-file`) that accept only the trusted frontend, bound the payload to 32 MiB,
decode images through `nativeImage`, and place file references only for a private (0700/0600) temporary copy
under `wharnex-attachment-copies/` with a sanitized bare file name; the eight newest copies are kept so a
pasted reference stays valid. Bytes are never executed or logged, and the project and the CLI are not involved.
Outside Desktop only the image action exists (async clipboard, PNG).

### Mode, model and effort from the composer

The composer toolbar of a CLI chat selects the mode, the model and the reasoning effort, and shows
the current choice of each. They are stored per chat (`cliPermission`, `cliModel`, `cliEffort`) and
passed as launch flags: Claude Code `--permission-mode`/`--dangerously-skip-permissions`, `--model`,
`--effort`; Codex `--sandbox`/`--ask-for-approval`, `-m`, `-c model_reasoning_effort=`. Modes are ask,
plan (Claude `plan`; Codex has no planning mode, so read-only), auto and full. An empty model or effort
leaves the CLI's own default. A model id may be typed ("Outro modelo…") but only a conservative
identifier shape reaches the shell, and effort values come from a closed allowlist. Changing any of the
three closes the chat's terminal and resumes the CLI's own session with the new flags, so the toolbar
never shows a value the running CLI is not using. Codex model choices and per-model supported reasoning
efforts come from the selected account's visible `model/list` catalog through its local CLI app-server.
The composer offers only the advertised Codex efforts, including `max` when the selected model supports
it; when the catalog is unavailable, it keeps conservative effort choices and accepts a manually entered
model id.

### Confirmed prompt submission

A composer prompt is typed into the CLI and submitted by a separate, delayed
Enter. A CLI that is still starting, or still absorbing the typed text, takes
that Enter as a new line or drops it, leaving the prompt unsent in its input
box. For both Codex and Claude the composer therefore uses the chat's terminal
lifecycle state: a CLI whose terminal was attached in the last few seconds
and has not reported any state yet is given a bounded moment (about 5 s) to
become ready before typing; when the CLI was idle, it
must leave idle within about 3 s of Enter, otherwise Enter is pressed again,
at most twice. Enter is never repeated when acceptance cannot be observed
(no terminal is observing the chat, the CLI was already working or blocked,
never reported a state, or the prompt is a CLI shortcut starting with `/`,
`!` or `#`); in those cases the prompt is typed and submitted at once. The prompt text itself is
never typed twice.

### Pasted files and large text

A CLI composer accepts pasted files, attached files and pasted text (text past
the large-paste threshold becomes an attachment, as in the other engines).
Codex receives each image as a separate bracketed paste containing only its
quoted path, followed by the user's prompt and one delayed Enter. Its own TUI
recognises that event and attaches the image natively; concatenating the path
with the prompt prevents that recognition. Text attachments, including large
clipboard pastes, stay files for both Codex and Claude: they are staged intact
and sent as file references, never flattened back into terminal input. The
prompt carries the selected filenames/paths; the CLI can read those attachments
through its normal host file access. Attachment contents and control bytes are
never interpreted as terminal input. Every terminal write remains bounded.

Attention references to native images retain the original attachment name and
the CLI's `[Image #N]` marker in paste-event order. Text/document attachments do
not consume image numbers. Wharnex does not invent native attachment tokens.
Files requiring a path are staged through `POST /api/sessions/{id}/cli-attachments`. It writes into
`cli-attachments/<chat>/` under the project's runtime state directory and returns the absolute path
used by the native image paste or document reference. That directory is normally under `~/.wharnex/`
and remains at the project's own `.harness/` while [state migration is deferred](../SoT/PROJECT_STATE.md).
A restored task registry from deferred storage waits for Desktop to resolve its current location
before it is referenced in another prompt. The endpoint keeps only a sanitised base name, requires
a plain chat id, rejects symlinked directories and bounds each file to 25 MiB. A storage failure
surfaces as an error and never triggers terminal recovery.

### Accounts and consumption panel

Panel options are rendered within the accounts header alongside refresh and close.
Adding and renaming accounts use a compact application dialog with validation,
keyboard focus management and cancellation. Renaming changes only the local
display label, including the default profile; it preserves the account id,
credential directory and running terminals. The default label is persisted under
the account preference key's `.default-label` suffix; an absent label retains the
existing default. Account credentials continue to be managed by the CLI itself.

A side drawer, "Contas CLI", lists the account profiles of Codex and Claude Code
(including profiles already present on disk), adds and forgets profiles, and signs each account in through the CLI's own login flow (`codex login`, `claude auth login`) in an embedded, short-lived host terminal that opens when an account is added signs an account out through the CLI's own logout command (`codex logout`, `claude auth logout`) over a narrow channel, `wharness:cli-usage:logout`, that names only engine and account and sits behind an inline two-step confirmation, removes a profile by signing it out first (history and the account directory are never deleted), switches
the active chat's account, and shows consumption read from each account's own
CLI home: tokens today / 7 days / 30 days and a 14-day bar chart for both CLIs,
the 5-hour and weekly rate-limit windows for Codex (drawn as what is left, counting down from 100%, or as what has been used, a personal choice kept on the machine; the warning colours follow usage in both views) (its session records carry
them as a fallback), and the last 5 hours for Claude Code (it publishes no plan limit
locally). The Desktop exposes one narrow, read-only channel
(`wharness:cli-usage:read`) that takes only an engine and an account id, resolves
the directory itself and returns numbers plus the subscription plan name (Codex: asked of the Codex CLI itself over its local app-server `account/read`, which keeps
the credentials with the CLI and answers even for an account with no sessions yet, with
`rate_limits.plan_type` in its session records as the fallback; Claude Code: only the plan fields of
`oauthAccount` in `.claude.json`, never its account identifiers), never message text, paths, e-mail addresses or
credentials; credential files are only checked for existence to show whether a
login exists.

Codex limit windows are refreshed through the CLI's bounded, read-only
`account/rateLimits/read` operation in that profile's own home. The `codex`
bucket, when present, takes precedence over the legacy single-bucket response.
Only numeric percentages, window durations and reset instants cross the bridge;
account identifiers, credits and other response fields are discarded. Each panel
refresh asks again, so a provider reset before the previously advertised date is
visible without another model turn or a new session log. If the CLI is unavailable
or cannot read limits, the latest local session snapshot remains the fallback.
This read does not authorize execution, resume a held chat, or infer that a
previously limited request can run.

### CLI updates

A CLI's own interactive update menu blocks the terminal before the first prompt,
so it is always disabled at launch (Codex `check_for_update_on_startup=false`,
Claude Code `DISABLE_AUTOUPDATER=1`). Wharnex handles updates itself through a
per-engine setting kept on the machine, default **manual**:

- **Manual**: the composer shows an explicit "Atualizar CLI" action with an
  inline two-step confirmation; it restarts the chat's terminal with the update
  step and resumes the session.
- **Automatic**: each terminal launch runs the update step at most once a day
  (a stamp under `~/.wharnex/<cli>/`), visibly in the terminal. A failed or
  offline update never prevents the CLI from starting.

The update command is `npm install -g @openai/codex@latest` (Codex) and
`claude update` (Claude Code); it runs in the user's own host shell.

### Session recovery and continuation

A reconnect reuses the chat's durable PTY and never relaunches the CLI. When the
terminal daemon lost the PTY, or the CLI exited, the chat offers (and for a lost
PTY performs) a resume in a new PTY using the chat’s exact native UUID. Claude
reserves a per-chat `--session-id` before its first conversation. Changing
engines resets the CLI session. Changing accounts within the same CLI preserves
the native conversation: after closing the old PTY, a narrow human-only endpoint copies only that session's native
history (and Claude subagent transcripts) into the destination profile and
returns its exact session UUID. Credentials and profile configuration are never
read or copied. Transfers reject symlinks, invalid identifiers and oversized
history. Failure leaves the account unchanged and reports an actionable error;
a transferred session resumes by exact UUID without a fresh-session fallback.
An open PTY alone does not establish that a Codex conversation exists. Applying
settings to an unused chat starts a fresh CLI with the selected profile and launch
options. A legacy Codex chat missing its native ID must be associated with its
conversation before an account transfer. The workbench never transfers or pins a
conversation based on project-wide active sessions. No schema or credential
migration is required.

Modern paginated Codex transfers run in a bounded Desktop worker thread through
`wharnex:cli-usage:transfer-codex-session`, with trusted-sender validation. The
adapter copies the selected native thread's SQLite metadata and its immutable
rollout ancestry, including compressed rollouts, rewriting only managed history
paths. Other conversations, operational logs, authentication and configuration
are excluded. SQLite schema/migration mismatches fail closed; the existing
profile is preserved. The CLI lazily rebuilds its history projection from those
rollouts. Native CLI-owned SQLite schemas remain external compatibility data.
The backend-only legacy fallback refuses paginated history instead of reporting
an incomplete transfer as successful. Transfers retain the current project and
native UUID; this feature is conversation continuity, not account delegation.


### Context transfer between engines

Changing the engine of a chat that has history offers **Transferir contexto**
or **Só mudar**. A transfer builds a bounded summary (the most recent messages,
at most about 12 KB) of what Wharnex recorded in the chat, which includes the
prompts the operator sent to a CLI but not the CLI's own replies (ephemeral
terminal output Wharnex never reads). It is delivered once as the new engine's
first prompt: as the CLI's initial argument, decoded by the shell from base64 so
no text is parsed as code, or as the first message of a `whx`/`Manual` chat,
which tells the assistant not to execute anything yet. The summary is never
sent without that explicit choice.

### Window close confirmation (same change)

Closing a window asks for confirmation only when it is the last regular Wharnex
window; other windows close directly (`SoT/UI_UX.md`).

## Consequences

- The invariant "the explicitly selected Codex Native engine is the exception to
  the planner not executing commands" is replaced by the human-terminal rule
  above.
- Chat archives no longer carry a native Codex ledger for new chats; previous
  native transcripts remain readable history and are never resumed.

## Addendum (2026-12-01): directives, remembered engine, compact composer chips

- Composer directives (`@file`, `@ref`, `@attach`, `@see`) are Wharnex notation. Before a prompt reaches a CLI stdin each marker is rewritten in place (`services/frontend/src/lib/engine/cliDirectives.ts`) into the CLIs' native `@path` file mention or plain prose; position is preserved and nothing is resolved by the backend. `@chat`/`@lib`/`@todo`/`@task` have no CLI equivalent and are reduced to their bare value.
- A new chat starts on the engine last chosen on this machine (`wharnex.engine.last.v1`), defaulting to `whx`.
- Composer choice chips are as wide as the selected option only; the configuration row wraps instead of scrolling.

### Ephemeral CLI turn activity (2026-12-02)

Pause availability, usage polling and the green conversation indicator follow
per-chat terminal lifecycle metadata, independently of Wharnex planner requests.
Codex emits OSC 7501 state; launches also request status and session-id title
metadata. The bounded decoder accepts only those fixed status labels and a
UUID (or the CLI's truncated UUID prefix), never arbitrary title prose. Claude launches merge static
UserPromptSubmit, Stop and StopFailure hooks through its per-process settings;
the hooks emit only fixed OSC title markers using `terminalSequence`, consume
no hook input and change no credentials or persistent account configuration.
A shell-return marker clears activity after process exit. No Codex hook-trust
bypass is enabled. Existing Claude processes acquire these hooks only on their
next launch; Wharnex never interrupts a running turn to install them.

The bounded stream decoder reads lifecycle control sequences, never assistant
prose or inactivity timers. State stays in renderer memory, including for
resident background chats, with generation ownership to reject late callbacks.
Unknown and idle sessions disable pause; explicit paused/limit holds preserve
their existing resume actions. PTY replay publishes its last lifecycle state
per frame, and real terminal exit clears the indicator. Activity is advisory UI
metadata, granting no execution or planner authority.

### Human questions, independent panes and native session names (2026-12-02)

The composer offers **Responder perguntas na CLI** as its persistent indicator.
No question toolbar is shown above the terminal. Opening the indicator reveals
reply controls below the terminal, adjacent to the composer, and forwards
Codex's native Shift+Left sequence directly through the existing human PTY
input queue. Claude focuses the live
question. Both expose arrow/Tab/Space/Enter/Escape buttons and a bounded text
reply field. No question or answer prose is parsed, no option is selected or
approved automatically, and the ordinary chat draft is preserved. The terminal
can be enlarged through the browser fullscreen surface without replacing its PTY.

The auxiliary composer/terminal area has independent per-pane disclosure controls,
not a Chat/Terminal/Both selector. Open panes sit side by side with an accessible
vertical width splitter and a shared height splitter. Both may be folded, and
folding preserves the draft, attachments and live terminal subscription. Geometry
and disclosure persist per project/window. The terminal starts only after a human
opens it (or restores that prior choice). Panel-owned composer disclosure also
controls the existing footer fold button, with no duplicate height handle.

A separate bounded worker reads only native session naming metadata. Codex uses
its exact UUID or unambiguous native title UUID prefix to read `threads.name` or
the legacy session name index; Claude reads custom/AI-title/summary metadata in
its pinned transcript. Missing/ambiguous identity does not pick another chat by
recency. Native UUIDs pin subsequent resumes/account changes. The tab follows the
native title, including background resident chats; stale reads after account/chat
changes are discarded. Existing Codex processes gain title identity metadata on
their next ordinary launch/resume; a rollout never interrupts a turn to install it.
Named Codex profiles explicitly bind both CODEX_HOME and SQLite home to their
runtime-owned account directory, overriding unrelated user configuration.

The used-context indicator offers explicit `/compact` through the same human
PTY, only while idle and with question controls closed. Compaction is never a
planner operation or an automatic approval. Its result remains CLI-owned.

Account meters and the accounts drawer share one in-flight read per engine and
profile. The active account refreshes every five seconds; other visible accounts
every twenty seconds, with immediate refresh on focus, manual refresh and turn
transitions. Polling stops with the last consumer and cannot overlap itself.
Live numeric windows take priority; historical fallback is marked approximate
and shows its original observation time. Native plan, usage and quota reads run
concurrently. No additional authentication data crosses the bridge.

### Durable display names and reboot recovery (2026-12-02)

CLI display names are machine-owned metadata at
`~/.wharnex/cli-account-labels.json`, independent of the frontend origin.
Named `profiles` and `save-label` IPC operations accept only engine, account id
and bounded display names, behind the trusted local sender boundary. Existing
browser labels seed missing names; durable custom names win over generic disk
labels and stale browser seeds. Atomic serialized writes preserve other windows
and the other CLI. The browser cache remains a web-only fallback. These operations
never open CLI configuration or credentials; display names cannot be reconstructed
from credentials if an old browser cache has already lost them.

Codex creates its own native session UUID; Wharnex no longer seeds Codex chats
or engine switches with a random UUID that the CLI never received. Native terminal
identity metadata pins the session while it is live. Before relaunch after a lost
PTY/reboot, the stored UUID is checked against the selected profile's native
metadata. A legacy unpinned placeholder may be repaired only through an exact,
unique native name in that same project/profile, never by latest activity or
prompt prose. Ambiguity preserves the chat and exposes a human-only native session
picker. Its bounded inventory contains only native IDs/names for that account and
project. Choosing one confirms that exact UUID again before resume. Existing live
PTYs reattach without relaunch; missing records never fall back to a fresh chat,
`--last`, writer takeover or credential copying. Claude retains its supported
caller-supplied session UUID.

### Mixed-version account IPC and allowance ownership (2026-12-02)

A renderer/preload may update while the existing main process still lacks the
new account-label IPC handlers. Only the exact missing-handler errors for the
named profile read/write operations permit temporary browser-cache compatibility.
Disk, validation, trust and other IPC errors remain errors. Missing-handler
operations are not repeatedly invoked in that preload lifetime; the next Desktop
process migrates the surviving local labels into the durable registry.

A usage-limit hold records both CLI engine and account profile. Late terminal
callbacks from a replaced account cannot add a hold to the new account. Banner,
composer actions and automatic continuation use the same account-scoping rule;
an old unscoped hold requires current live allowance evidence before display.
Fresh live allowance from the exact account supersedes replayed historical limit
text. Recorded limits copied with a conversation are not proof about the target
account. Automatic resume rechecks the owning account at timer delivery.

### Removed profiles and preferred account selection (2026-12-02)

Removing a named profile records a durable exclusion in the Wharnex account-label
registry. Discovery and stale browser seeds must not recreate it while its CLI
history directory remains. Explicitly saving that exact profile is the only
restoration action. Removal retains the existing logout confirmation boundary;
it does not delete history or credentials directories, and failures are shown
on the affected row. Legacy cache-only operation retains a local exclusion too.

Each engine has a persisted preferred profile, selected explicitly in the accounts
drawer. It is separate from the native `default` profile identity and never maps
one profile's credentials into another's home. New chats and explicit engine
switches capture the selected profile ID; existing chats/PTYs retain their own
identity. Removing the preferred named profile restores the native default as the
preference. The additive `forgotten` and `preferred` registry fields retain schema
v1 compatibility; absence means no exclusions and native default. The named
`set-default` IPC accepts only engine/profile identity behind the trusted sender.

### Account priorities and Claude allowance metadata

Accounts are tried in the operator's priority order. Automatic selection requires
recent numeric quota evidence, a non-exhausted short window and at least 5% of
the weekly allowance remaining. Unknown quotas and lower weekly allowances
require manual selection. Exhaustion switches a conversation through the same
exact-native-session transfer boundary as a human account change. Failures keep
the hold and surface the error. No prompt is resubmitted automatically.

New-chat creation must remain available regardless of account quota. When the
remembered CLI engine has no eligible new-chat account, Wharnex tries the other
CLI engine with its own account priorities, then creates a WHX chat if neither
can supply an account. Profile-discovery failures also allow this fallback.
This selection happens before any prompt or PTY is started; existing chats and
their account identities are unchanged. WHX creation does not require a quota
check. Explicit Manual/WHX creation keeps its selected engine.

Claude launches install a process-local status-line command. That command reads
bounded CLI status metadata on stdin and persists only numeric five-hour and
seven-day allowance windows and the observation time in its own profile.
Credentials and response prose are excluded. This is an explicit metadata-only
exception to static hooks consuming no stdin. Quota evidence older than five minutes remains visible as a dated local record until each window resets. Automatic selection still rejects stale evidence.
Every running Claude session re-emits its own last-seen numbers, so the record tracks sessions by
hashed id and takes each window from the session whose reported numbers moved most recently. A window
that merely lapsed is not a change, sessions are retired by when they last reported (at most eighteen,
within the Desktop's 4 KiB read bound), and each window is selected on its own, so an idle session can
neither pass for news nor hide a window it does not report. The Desktop applies the same per-window
selection and holds a window's highest reading against lower ones for three minutes, because usage
inside one window only grows; a persistent lower reading (a plan change) or a new window is accepted.
The status line is installed at launch, so sessions started earlier keep the previous behaviour until
relaunched; the Desktop-side hold covers them. The record's shape is unchanged apart from an additive
per-session `seenAt`; no migration is required.
Priority order is stored in the workbench's per-engine local settings. Existing
preferred-account settings seed the initial order.

### Bounded consumption sampling

Desktop shares in-flight allowance reads across trusted windows by exact engine
and profile. A completed result is reusable for five seconds, with at most sixteen
entries. Failed reads are immediately retryable and logout invalidates the sample.
Trust checks precede sampling. This cache never changes account selection rules.

Codex consumption projects only bounded numeric usage windows and plan labels
from a 256 KiB tail. Up to 600 projected file results may be reused for sixty
seconds while device, inode, size, modification time and change time match.
Every lookup validates the path, rejects symlinks and opens nonblocking with
no-follow semantics. Non-regular files are rejected before reading. Concurrent
file modification prevents caching. Transcript text is discarded after projection,
and no new disk cache is created.

An explicit account-panel action may restart the active Claude CLI through the existing settings restart boundary to load the status-line collector. It preserves the native session. The collector refreshes locally once per minute while the CLI is running.
