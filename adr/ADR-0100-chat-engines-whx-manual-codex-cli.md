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
  references become quoted absolute paths in the prompt. Direct attachments are
  not available for CLI engines. Input is bounded and session-scoped; raw PTY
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

For a CLI engine the terminal owns the whole Agent area (full width) and only the
chat composer floats over it; every interaction goes through the composer. If a
send finds the PTY gone, the terminal is resumed and the operator is asked to
resend. Wharnex's own agents (`whx`, Manual) and the CLI agents use different icon
families: CLI agents sit inside a terminal-window frame, Wharnex agents are free
glyphs, and the accounts drawer uses its own terminal-agent icon.

### Accounts and consumption panel

A side drawer, "Contas CLI", lists the account profiles of Codex and Claude Code
(including profiles already present on disk), adds and forgets profiles, and signs each account in through the CLI's own login flow (`codex login`, `claude auth login`) in an embedded, short-lived host terminal that opens when an account is added signs an account out through the CLI's own logout command (`codex logout`, `claude auth logout`) over a narrow channel, `wharness:cli-usage:logout`, that names only engine and account and sits behind an inline two-step confirmation, removes a profile by signing it out first (history and the account directory are never deleted), switches
the active chat's account, and shows consumption read from each account's own
CLI home: tokens today / 7 days / 30 days and a 14-day bar chart for both CLIs,
the 5-hour and weekly rate-limit windows for Codex (drawn as what is left, counting down from 100%, or as what has been used, a personal choice kept on the machine; the warning colours follow usage in both views) (its session records carry
them), and the last 5 hours for Claude Code (it publishes no plan limit
locally). The Desktop exposes one narrow, read-only channel
(`wharness:cli-usage:read`) that takes only an engine and an account id, resolves
the directory itself and returns numbers plus the subscription plan name (Codex: asked of the Codex CLI itself over its local app-server `account/read`, which keeps
the credentials with the CLI and answers even for an account with no sessions yet, with
`rate_limits.plan_type` in its session records as the fallback; Claude Code: only the plan fields of
`oauthAccount` in `.claude.json`, never its account identifiers), never message text, paths, e-mail addresses or
credentials; credential files are only checked for existence to show whether a
login exists.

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
PTY performs) a resume in a new PTY: Codex `resume --last`, Claude Code
`--resume <id>` with a per-chat `--session-id`, each falling back to a new
session when none exists. A chat's CLI session is reset when its engine or
account changes.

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
