# ADR-0104 — CLI work tracking and Git completion review

Status: Accepted by explicit operator request, 2026-12-02.

Codex and Claude remain human Host PTY surfaces (ADR-0100). Their composer adds
work tracking instructions and creates a task registry before dispatching the
human request. This grants no execution permission, generic IPC, model-plan,
Policy bypass or Wharnex verification/Apply status.

## Tasks and cycle ownership

The existing bounded attachment staging boundary creates a JSON data file under
`.harness/cli-attachments/<chat_id>/<timestamp>-wharnex-tasks.json`. It contains
`schema=wharnex.cli-tasks/v1`, exact chat/cycle identity and at most 100 tasks with
`id`, `title` and `pending|in_progress|completed|cancelled` status. The CLI receives
its exact path and instructions to update it with ordinary permitted file-editing
tools before work and at task transitions. Native `update_plan`, `TodoWrite` and
Claude Task tools are optional mirrors, since their availability varies by CLI.
A valid nonempty registry owns the displayed list; an empty seed preserves the
current native cycle task list when one exists. An empty seed must never erase
confirmed native tasks. Native task timestamps must be at or after the registry
creation timestamp encoded in its UTC filename, so a new seed cannot revive an
older cycle. Invalid registry data remains an explicit error.
Instructions cannot guarantee model compliance: missing/invalid task data and a
completed response with unfinished tasks are explicitly visible, never reported
as successful task completion. CLI permissions and repository instructions win.

Incremental requests retain unfinished tasks. Only a confirmed completed native
cycle clears the active list, before the next composer dispatch, by staging a new
empty registry with a new cycle UUID. Failed dispatch restores the previous UI
cycle/baseline/registry pointer; no retry silently resubmits the request. Interrupted
turns preserve their task list. Older lifecycle events cannot finish a newly sent
request. Registry refreshes may update tasks while the native log is catching up.
Old registry files follow the existing project attachment lifecycle.

The trusted named native-reader IPC accepts registry identity metadata, never an
arbitrary file path. Project ownership must match the exact native session. Reads
reject symlinks, nonregular files, invalid UTF-8, identity mismatches, duplicate IDs,
unknown statuses and data over 128 KiB. All text remains inert UI data. Only bounded
cycle/registry and Git-reference metadata persists in renderer storage. Native
summaries, transcript bodies and raw PTY output are not added to audit history or
operational logs by this feature.

## Native lifecycle and identity

Root lifecycle observation uses explicit Codex task/turn events and Claude
user/end-turn/duration records. Final summaries use visible native assistant text,
never private reasoning or terminal prose matching. Background resident chats
observe the same exact session. Unknown state remains unknown. Structured native
state supplements the live OSC channel; stale native events cannot overwrite a
newer observed live completion.

On Linux, an old Codex process without a saved session identity can be identified
by its open native rollout file handles. Read only process name, cwd and fd-link
metadata; never arguments, environment, credentials or file descriptor contents.
The account/project/native SQLite identity must agree, and multiple live root
candidates fail closed. Never adopt the newest project session as a fallback.

## Read-only review

Before the first composer request in a cycle, capture each available repository's
HEAD SHA and pre-existing dirty path metadata (bounded to 32 repositories). On
explicit review, compare the initial SHA with the current exact HEAD through the
existing read-only Git preview and expose current pending file diffs separately.
This retains committed changes as well as uncommitted ones. Git diff disables
external diff drivers and textconv helpers; no remote refresh is requested.

The result is the exact Git content difference over that interval, not proof that
one CLI authored every change. Concurrent/pre-existing edits are labelled. Missing
initial references, repositories without Git, unavailable/truncated diffs and
limited summaries are reported explicitly. Existing terminal and draft state stay
mounted while reviewing; there is no automatic commit, Apply or execution.

Compatibility: existing chats/accounts/PTYs are preserved. New launch instructions
apply at next CLI launch; existing CLI processes receive tracking instructions on
the next composer submission. The updated native reader requires Desktop restart.
