-- SQLite application schema v1. Public legacy IDs are preserved.
CREATE TABLE IF NOT EXISTS harness_sessions (
    id text PRIMARY KEY NOT NULL,
    project_path text NOT NULL,
    state text NOT NULL,
    created_at timestamp NOT NULL,
    updated_at timestamp NOT NULL DEFAULT (now()),
    payload json NOT NULL CHECK (payload IS NULL OR json_valid(payload)),
    slim json CHECK (slim IS NULL OR json_valid(slim)));
CREATE TABLE IF NOT EXISTS harness_known_projects (
    project_path text PRIMARY KEY NOT NULL,
    name text NOT NULL DEFAULT '',
    last_seen_at timestamp NOT NULL DEFAULT (now())
);
CREATE TABLE IF NOT EXISTS harness_forgotten_projects (
    project_path text PRIMARY KEY NOT NULL,
    forgotten_at timestamp NOT NULL DEFAULT (now())
);
CREATE TABLE IF NOT EXISTS legacy_session_migrations (
    snapshot_sha256 text PRIMARY KEY NOT NULL,
    source_path text NOT NULL,
    imported_records integer NOT NULL,
    migrated_at timestamp NOT NULL DEFAULT (now())
);
CREATE TABLE IF NOT EXISTS harness_events (
    id text PRIMARY KEY NOT NULL,
    session_id text NOT NULL,
    type text NOT NULL,
    occurred_at timestamp NOT NULL,
    data json NOT NULL CHECK (data IS NULL OR json_valid(data))
);
CREATE TABLE IF NOT EXISTS harness_execution_errors (
    id text PRIMARY KEY NOT NULL,
    session_id text NOT NULL,
    chat_id text NOT NULL DEFAULT '',
    root_request_id text NOT NULL DEFAULT '',
    request_id text NOT NULL DEFAULT '',
    plan_id text NOT NULL DEFAULT '',
    stage text NOT NULL DEFAULT 'execution',
    error text NOT NULL,
    cause text NOT NULL DEFAULT '',
    failure_kind text NOT NULL DEFAULT '',
    status_code integer,
    logs json NOT NULL DEFAULT '[]' CHECK (logs IS NULL OR json_valid(logs)),
    status text NOT NULL DEFAULT 'open',
    gpt_solution json CHECK (gpt_solution IS NULL OR json_valid(gpt_solution)),
    occurred_at timestamp NOT NULL,
    resolved_at timestamp,
    updated_at timestamp NOT NULL DEFAULT (now())
);
CREATE TABLE IF NOT EXISTS harness_project_knowledge (
    project_path text PRIMARY KEY NOT NULL,
    content text NOT NULL DEFAULT '',
    version integer NOT NULL DEFAULT 0,
    updated_at timestamp NOT NULL DEFAULT (now()),
    updated_by_request_id text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS harness_project_knowledge_state (
    project_path text PRIMARY KEY NOT NULL,
    revision bigint NOT NULL DEFAULT 0,
    updated_at timestamp NOT NULL DEFAULT (now()),
    updated_by_request_id text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS harness_project_knowledge_entries (
    project_path text NOT NULL,
    knowledge_id text NOT NULL,
    content text NOT NULL,
    category text NOT NULL DEFAULT '',
    version integer NOT NULL DEFAULT 1,
    updated_at timestamp NOT NULL DEFAULT (now()),
    updated_by_request_id text NOT NULL DEFAULT '',
    PRIMARY KEY (project_path, knowledge_id)
);
CREATE TABLE IF NOT EXISTS harness_workspace_chats (
    id text PRIMARY KEY NOT NULL,
    project_path text NOT NULL,
    session_id text NOT NULL DEFAULT '',
    title text NOT NULL DEFAULT '',
    chatgpt_url text NOT NULL DEFAULT '',
    saved_at timestamp,
    archived_at timestamp,
    created_at timestamp NOT NULL DEFAULT (now()),
    updated_at timestamp NOT NULL DEFAULT (now()),
    payload json NOT NULL DEFAULT '{}' CHECK (payload IS NULL OR json_valid(payload)),
    conversation_id text NOT NULL DEFAULT '',
    remote_project_ref text NOT NULL DEFAULT '',
    remote_title text NOT NULL DEFAULT '',
    remote_state text NOT NULL DEFAULT '',
    changelog_heading text NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS harness_project_todos (
    id text PRIMARY KEY NOT NULL,
    project_path text NOT NULL,
    created_at timestamp NOT NULL DEFAULT (now()),
    updated_at timestamp NOT NULL DEFAULT (now()),
    payload json NOT NULL DEFAULT '{}' CHECK (payload IS NULL OR json_valid(payload))
);
CREATE TABLE IF NOT EXISTS harness_chat_items (
    chat_id text NOT NULL,
    item_id text NOT NULL,
    created_at timestamp NOT NULL DEFAULT (now()),
    payload json NOT NULL CHECK (payload IS NULL OR json_valid(payload)),
    PRIMARY KEY (chat_id, item_id)
);
CREATE TABLE IF NOT EXISTS harness_chat_agent_provider_state (
    provider text PRIMARY KEY NOT NULL,
    paused boolean NOT NULL DEFAULT false CHECK (paused IN (0,1)),
    paused_until timestamp,
    reason text NOT NULL DEFAULT '',
    rate_limit_level integer NOT NULL DEFAULT 0,
    last_rate_limit_at timestamp,
    last_rate_limit_source text NOT NULL DEFAULT '',
    last_valid_bundle_at timestamp,
    updated_at timestamp NOT NULL DEFAULT (now())
);
CREATE TABLE IF NOT EXISTS harness_chat_agent_processing_samples (
    provider text NOT NULL DEFAULT 'chatgpt',
    request_id text NOT NULL,
    conversation_id text NOT NULL DEFAULT '',
    duration_ms bigint NOT NULL CHECK (duration_ms > 0),
    created_at timestamp NOT NULL DEFAULT (now()),
    PRIMARY KEY (provider, request_id)
);
CREATE TABLE IF NOT EXISTS harness_tasks (
    task_id text PRIMARY KEY NOT NULL,
    type text NOT NULL,
    source text NOT NULL DEFAULT 'chat',
    project_id text NOT NULL DEFAULT '',
    chat_id text NOT NULL DEFAULT '',
    session_id text NOT NULL DEFAULT '',
    request_id text NOT NULL DEFAULT '',
    root_request_id text NOT NULL DEFAULT '',
    conversation_id text NOT NULL DEFAULT '',
    parent_task_id text NOT NULL DEFAULT '',
    plan_id text NOT NULL DEFAULT '',
    title text NOT NULL DEFAULT '',
    description text NOT NULL DEFAULT '',
    condition text NOT NULL DEFAULT '',
    priority integer NOT NULL DEFAULT 0,
    status text NOT NULL,
    not_before timestamp NOT NULL DEFAULT (now()),
    attempt integer NOT NULL DEFAULT 0,
    max_attempts integer NOT NULL DEFAULT 6,
    dedupe_key text NOT NULL DEFAULT '',
    assigned_worker text NOT NULL DEFAULT '',
    keep_flowing boolean NOT NULL DEFAULT false CHECK (keep_flowing IN (0,1)),
    lease_owner text NOT NULL DEFAULT '',
    lease_expires_at timestamp,
    payload json NOT NULL DEFAULT '{}' CHECK (payload IS NULL OR json_valid(payload)),
    last_error text NOT NULL DEFAULT '',
    created_at timestamp NOT NULL DEFAULT (now()),
    updated_at timestamp NOT NULL DEFAULT (now())
);
CREATE TABLE IF NOT EXISTS harness_chat_agent_task_events (
    id text PRIMARY KEY NOT NULL,
    task_id text NOT NULL,
    request_id text NOT NULL DEFAULT '',
    root_request_id text NOT NULL DEFAULT '',
    session_id text NOT NULL DEFAULT '',
    chat_id text NOT NULL DEFAULT '',
    project_id text NOT NULL DEFAULT '',
    type text NOT NULL,
    occurred_at timestamp NOT NULL DEFAULT (now()),
    data json NOT NULL DEFAULT '{}' CHECK (data IS NULL OR json_valid(data))
);
CREATE TABLE IF NOT EXISTS harness_operational_log (
    id text PRIMARY KEY NOT NULL,
    occurred_at timestamp NOT NULL,
    source text NOT NULL,
    component text NOT NULL,
    level text NOT NULL,
    category text NOT NULL,
    event text NOT NULL,
    message text NOT NULL DEFAULT '',
    session_id text NOT NULL DEFAULT '',
    request_id text NOT NULL DEFAULT '',
    root_request_id text NOT NULL DEFAULT '',
    chat_id text NOT NULL DEFAULT '',
    task_id text NOT NULL DEFAULT '',
    plan_id text NOT NULL DEFAULT '',
    project_id text NOT NULL DEFAULT '',
    event_ref text NOT NULL DEFAULT '',
    data json NOT NULL DEFAULT '{}' CHECK (data IS NULL OR json_valid(data)),
    trace_id text NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS wharnex_automation_holds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sid text NOT NULL UNIQUE,
    uid uuid NOT NULL UNIQUE DEFAULT (gen_random_uuid()),
    active boolean NOT NULL DEFAULT false CHECK (active IN (0,1)),
    held_until timestamp,
    level integer NOT NULL DEFAULT 0,
    reason text NOT NULL DEFAULT '',
    source text NOT NULL DEFAULT '',
    updated_at timestamp NOT NULL DEFAULT (now())
);
CREATE TABLE IF NOT EXISTS wharnex_ui_test_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sid text NOT NULL UNIQUE,
    uid uuid NOT NULL UNIQUE DEFAULT (gen_random_uuid()),
    project_path text NOT NULL,
    environment_id text NOT NULL,
    test_id text NOT NULL,
    profile_id text NOT NULL DEFAULT '',
    origin text NOT NULL,
    covers json NOT NULL DEFAULT '[]' CHECK (covers IS NULL OR json_valid(covers)),
    digests json NOT NULL DEFAULT '{}' CHECK (digests IS NULL OR json_valid(digests)),
    sealed_state text NOT NULL,
    captured_at timestamp NOT NULL,
    expires_at timestamp NOT NULL,
    CONSTRAINT wharnex_ui_test_sessions_target_key UNIQUE (project_path, environment_id, test_id)
);
CREATE INDEX IF NOT EXISTS harness_sessions_project_created_idx
    ON harness_sessions (project_path, created_at, id);
CREATE INDEX IF NOT EXISTS harness_known_projects_seen_idx
    ON harness_known_projects (last_seen_at DESC, project_path);
CREATE INDEX IF NOT EXISTS harness_events_session_time_idx
    ON harness_events (session_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS harness_execution_errors_session_time_idx
    ON harness_execution_errors (session_id, occurred_at DESC, id);
CREATE INDEX IF NOT EXISTS harness_execution_errors_chat_status_idx
    ON harness_execution_errors (chat_id, status, occurred_at DESC);
CREATE INDEX IF NOT EXISTS harness_execution_errors_root_status_idx
    ON harness_execution_errors (session_id, root_request_id, status);
CREATE INDEX IF NOT EXISTS harness_project_knowledge_entries_project_idx
    ON harness_project_knowledge_entries (project_path, knowledge_id);
CREATE INDEX IF NOT EXISTS harness_workspace_chats_project_updated_idx
    ON harness_workspace_chats (project_path, updated_at DESC, id);
CREATE INDEX IF NOT EXISTS harness_workspace_chats_conversation_idx
    ON harness_workspace_chats (conversation_id) WHERE conversation_id <> '';
CREATE INDEX IF NOT EXISTS harness_project_todos_project_updated_idx
    ON harness_project_todos (project_path, updated_at DESC, id);
CREATE INDEX IF NOT EXISTS harness_chat_items_chat_created_idx
    ON harness_chat_items (chat_id, created_at, item_id);
CREATE INDEX IF NOT EXISTS harness_chat_agent_processing_samples_recent_idx
    ON harness_chat_agent_processing_samples (provider, created_at DESC);
CREATE INDEX IF NOT EXISTS harness_tasks_ready_idx
    ON harness_tasks (status, not_before, priority, created_at);
CREATE INDEX IF NOT EXISTS harness_tasks_conversation_idx
    ON harness_tasks (conversation_id, status);
CREATE INDEX IF NOT EXISTS harness_tasks_request_idx
    ON harness_tasks (root_request_id, request_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS harness_tasks_dedupe_active_idx
    ON harness_tasks (dedupe_key)
    WHERE source<>'orchestrator' AND dedupe_key <> ''
      AND status IN ('PENDING','LEASED','RUNNING','WAITING');
CREATE INDEX IF NOT EXISTS harness_chat_agent_task_events_task_idx
    ON harness_chat_agent_task_events (task_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS harness_chat_agent_task_events_request_idx
    ON harness_chat_agent_task_events (root_request_id, request_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS harness_operational_log_time_idx ON harness_operational_log (occurred_at DESC);
CREATE INDEX IF NOT EXISTS harness_operational_log_level_idx ON harness_operational_log (level, occurred_at DESC);
CREATE INDEX IF NOT EXISTS harness_operational_log_component_idx ON harness_operational_log (component, occurred_at DESC);
CREATE INDEX IF NOT EXISTS harness_operational_log_request_idx ON harness_operational_log (request_id, occurred_at) WHERE request_id <> '';
CREATE INDEX IF NOT EXISTS harness_operational_log_root_idx ON harness_operational_log (root_request_id, occurred_at) WHERE root_request_id <> '';
CREATE INDEX IF NOT EXISTS harness_operational_log_chat_idx ON harness_operational_log (chat_id, occurred_at) WHERE chat_id <> '';
CREATE INDEX IF NOT EXISTS harness_operational_log_session_idx ON harness_operational_log (session_id, occurred_at) WHERE session_id <> '';
CREATE INDEX IF NOT EXISTS harness_events_time_type_idx ON harness_events (occurred_at, type);
CREATE INDEX IF NOT EXISTS harness_operational_log_trace_idx ON harness_operational_log (trace_id, occurred_at) WHERE trace_id <> '';
CREATE INDEX IF NOT EXISTS wharnex_ui_test_sessions_project_expiry_idx
    ON wharnex_ui_test_sessions (project_path, expires_at);
INSERT INTO harness_chat_agent_provider_state (provider) VALUES ('chatgpt') ON CONFLICT (provider) DO NOTHING;
PRAGMA application_id=1464356440;
PRAGMA user_version=1;
