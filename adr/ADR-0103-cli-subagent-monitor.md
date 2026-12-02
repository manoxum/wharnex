# ADR-0103 — Read-only native CLI subagent monitoring

Status: Accepted by explicit operator request, 2026-12-02.

The Codex/Claude composer exposes a subagent count, a status list and a live
read-only transcript viewer. This is a human observability surface; it grants no
execution, approval, model-plan, shell, account or agent-control capability.

A named trusted Desktop IPC operation reads only an explicitly identified native
session in its selected CLI account. Codex descendants are discovered by native
`threads.source.subagent.thread_spawn.parent_thread_id` ancestry, never by newest
project session. Claude children are found beneath that exact session's native
`subagents/` directory, including workflow subdirectories. Selected transcript
IDs must belong to the discovered descendants. No caller supplies a file path.

Read native lifecycle events and status metadata, not assistant prose, to classify
working/completed/interrupted/failed agents. Unconfirmed status remains unknown
and is excluded from the working count. Claude parent tool results can confirm
agent completion. Codex children may have a different working directory while
retaining an explicit parent relationship. File modification age does not prove
completion. A failed refresh is visible and does not present a stale count as live.

Reads run in a bounded background Worker; profile and transcript paths reject
symlinks and escapes. Discovery is bounded to 64 agents and eight Codex ancestry
levels. Each read takes bounded file ends; visible messages are clipped, limited
to the latest 160 entries and 256 KiB per selected transcript. Omitted history is
labelled. Private reasoning blocks and unrelated chats are excluded. Credentials,
configurations and raw PTY output are never read by this feature. Native message
text is UI data only: never interpreted as HTML, replayed, executed, logged,
automatically persisted or sent to a model. Renderer teardown drops the snapshot.

The active composer refreshes every five seconds, or every two seconds while the
list/viewer is open, without overlapping reads. Hidden documents stop polling;
focus/visibility restoration refreshes immediately. Account/chat/native-session
changes invalidate delayed responses. The transcript follows new entries until
the user scrolls back; following can be resumed explicitly. Existing composer
drafts, PTYs and native CLI operation are preserved. Missing Desktop capability or
native session identity is shown explicitly, without guessing another session.

Native format references:

- [Codex protocol lifecycle events](https://github.com/openai/codex/blob/main/codex-rs/protocol/src/protocol.rs)
- [Codex native thread ancestry](https://github.com/openai/codex/blob/main/codex-rs/rollout-trace/src/reducer/thread.rs)
- [Claude native subagent transcripts](https://code.claude.com/docs/en/hooks#subagentstop)
