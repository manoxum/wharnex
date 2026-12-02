# ADR-0101 — Retire the Orchestrator workspace

Date: 2026-12-02
Status: Accepted (explicit operator request)

Wharnex now exposes only Editor and Agent (Agentic). This supersedes ADR-0032
and the Orchestrator-specific requirements of ADR-0078/0081/0082 and the SoTs.
General application orchestration, browser task scheduling, Agent plans,
Protected execution and human CLI engines remain separate existing capabilities.

Remove the Orchestrator panels, navigation, bootstrap route, task references,
remote-webapp surface, planner protocol/schema, HTTP APIs, store initialization,
application task model, execution Workers, request/download handlers, pins,
capacity accounting and dedicated styles. Shared release-note generation remains
in its utility domain. No substitute task planner or hidden feature flag remains.

Compatibility is read-only history: existing database tables are not dropped.
On database initialization, active browser jobs of the removed types and their
legacy task chat identities become CANCELLED, preserving their identities,
payloads and event history. Both queue claim implementations exclude these
legacy identities before charging an attempt. New jobs reject the removed types.
Old bootstrap preferences normalize to Agent. Archived bundle names remain
parseable only for historical accounting; they cannot invoke retired execution.

Tests for removed behavior are retired with the implementation. Queue partition,
FIFO, notification, browser ownership and generic task-card coverage remains on
the surviving task families. Regression tests prove the two workspace modes,
rejection of removed job types and inertness of previously persisted jobs.

Styling exception: deleting obsolete controls does not redesign the surviving
shell and composer. Their existing styling is retained for this removal; the
removed mode's dedicated styles are deleted.
