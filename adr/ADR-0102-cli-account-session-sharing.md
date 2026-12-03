# ADR-0102 — Explicit encrypted CLI account-session sharing

Status: Accepted for permanent export/import by operator request (2026-12-02).
Owner-online temporary delegation requirements are confirmed (2026-12-03); its execution boundary and transport implementation remain pending.

## Decision

Codex and Claude accounts expose explicit Exportar sessão and Importar sessão
operations. They transfer login access, not a conversation archive. A password-
encrypted `.whxa` package contains only the selected CLI-owned credential file as
opaque bytes. Authentication files are neither parsed nor exposed to the renderer.
No operation runs automatically, signs the source out, selects another account
for a live chat or overwrites an existing profile.

Use scrypt with fixed bounded parameters and AES-256-GCM with random salt/nonce
and authenticated format metadata. File and password lengths are bounded; format,
engine, authentication tag, payload length and strict package shape are validated.
Only private files/directories and exclusive new-profile creation are allowed.
Configuration, trust decisions, hooks, plugins, transcripts and other files never
travel with the package. Wrong passwords, corrupt packages, missing file-backed
login and unsupported OS keychain storage fail with static actionable errors.

The trusted main process owns native save/open dialogs. Passwords cross only a
named secret-input channel; decrypted bytes never cross IPC or enter operational
logs. This explicitly narrows the previous absolute CLI credential-copy prohibition
for this human-requested workflow; ordinary usage, title, switching and automation
operations retain their prior prohibition. Existing accounts require no migration.

## Temporary access

An authentication copy cannot enforce a deadline, revocation or token budget
against an independent recipient. Enforceable temporary access requires a live
owner or service retaining credentials and a separately specified delegation
protocol; it is not implemented or advertised as permanent encrypted export.

## Package parameters

The v1 envelope is published in `schemas/cli-account-session.schema.json`. It uses
scrypt N=32768/r=8/p=1 with a 64 MiB allocation bound, a random 16-byte salt,
a random 12-byte AES-GCM nonce and a 16-byte authentication tag. Credential input
is limited to 1 MiB and encrypted archives to 2 MiB; KDF parameters cannot be
chosen by an imported file. The format, engine and permanent kind are AAD-bound.
Passwords require at least 12 Unicode characters and at most 1024 UTF-8 bytes.
The implementation uses Node's built-in asynchronous crypto primitives; see
[the Node crypto API](https://nodejs.org/api/crypto.html).

## Confirmed temporary delegation requirements (2026-12-03)

The owner accepts remaining online. Temporary sharing is a separate, revocable
remote-session capability; it must not contain a copy of provider credentials.
The owner selects both a deadline and a maximum token allowance. Access ends at
whichever limit occurs first. A terminal grant remains visible to the recipient
as a blocked, highlighted account with the reason (expired time, exhausted token
budget, or owner revocation) and an explicit remove action, preserving the local
conversation record. Removing the recipient row never revives the grant.

A temporary capability must not reuse ordinary remote pairing, which authorizes
broader workspace APIs. It must be scoped to its grant and account, exclude host
shell/configuration/credential access, and be checked on each remote request and
in-flight cancellation boundary. Usage must be attributed to that grant rather
than the owner's aggregate account statistics. A token budget is not enforced
merely by placing a number in an exported file or by reading historical quota.
The provider execution scope (conversation-only versus a separately isolated
coding project) is still awaiting operator selection. Permanent encrypted export
remains supported, with no advertised expiry or token ceiling.
