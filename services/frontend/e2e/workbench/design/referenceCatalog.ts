import type { ChatAgentTask, ChatItem, ContextInspection, GitContributorsOverview } from '../../../src/types'
import { api } from '../../../src/lib/transport/http/api'
import type { ExecutionFIFOItem } from '../../../src/lib/execution/history/executionQueueView'
import { projectPath, session } from '../catalog'

const timestamp = session.created_at
const task: ChatAgentTask = {
  task_id: 'task-atlas', type: 'AWAIT_RESPONSE', source: 'chat', project_id: projectPath, chat_id: 'chat-fixture',
  session_id: session.id, request_id: 'atlas-review', root_request_id: 'atlas-review', conversation_id: '', parent_task_id: '',
  title: 'Rever o projeto Atlas', priority: 0, status: 'ATTENTION', not_before: timestamp, attempt: 1, max_attempts: 3,
  dedupe_key: '', assigned_worker: '', keep_flowing: false, lease_owner: '', payload: { prompt: 'Rever a navegação e a apresentação do projeto Atlas.' },
  last_error: 'A aguardar orientação do operador.', created_at: timestamp, updated_at: timestamp,
}
export const referenceMessages: ChatItem[] = [
  { id: 'reference-user', role: 'user', text: 'Revê a apresentação do projeto Atlas. Mantém os fluxos de trabalho, os atalhos e as sessões existentes.', createdAt: timestamp },
  { id: 'reference-reply', role: 'harness', text: 'Vou verificar a navegação e a composição do workspace.\n\n- O editor mantém os documentos abertos.\n- A fila apresenta a ordem de execução.\n- Os filtros e as ações continuam disponíveis nos painéis.', createdAt: timestamp },
]
export const referenceQueue: ExecutionFIFOItem[] = [
  { key: 'first', chatId: 'chat-fixture', chatTitle: 'Verificar a navegação', planId: 'atlas-navigation', status: 'queued', position: 1, addedAt: Date.parse(timestamp) },
  { key: 'second', chatId: 'chat-fixture', chatTitle: 'Verificar o editor', planId: 'atlas-editor', status: 'queued', position: 2, addedAt: Date.parse(timestamp) },
]

const entries: ContextInspection['entries'] = [
  { path: 'src/app.ts', kind: 'file', status: 'included', size: 1200, created_at: timestamp, modified_at: timestamp, configurable: true },
  { path: 'README.md', kind: 'file', status: 'included', size: 620, created_at: timestamp, modified_at: timestamp, configurable: true },
  { path: 'package.json', kind: 'file', status: 'included', size: 300, created_at: timestamp, modified_at: timestamp, configurable: true },
  { path: 'node_modules', kind: 'directory', status: 'excluded', rule: 'mandatory', configurable: false },
]
const weeks = [1, 3, 2, 5, 2, 4, 9, 2, 7, 3, 6, 4].map((commits, index) => ({
  started_at: new Date(Date.UTC(2026, 11, 14 - (11 - index) * 7)).toISOString(), commits, additions: commits * 12, deletions: commits * 2,
}))
const contributors: GitContributorsOverview = {
  contributors: ['Alice', 'Bruno', 'Camila'].map((name, index) => ({
    name, email: `${name.toLowerCase()}@example.test`, commits: 22 - index * 5, additions: 85 - index * 5, deletions: index * 9,
    first_commit_at: weeks[0].started_at, last_commit_at: weeks.at(-1)!.started_at, weekly_commits: weeks.map((week) => (week.commits + index) % 4),
  })),
  weeks, days: weeks, total_commits: weeks.reduce((total, week) => total + week.commits, 0), truncated: false,
}

export function installReferenceCatalog() {
  Object.assign(api, {
    projectTasks: async () => ({ tasks: [task], next_cursor: '', has_more: false }),
    contextInspection: async (): Promise<ContextInspection> => ({
      snapshot_id: 'atlas-review', sha256: 'a1b2c3d4e50572', project_root: projectPath, included_files: 3, excluded_items: 1, included_bytes: 2120, roots: [], entries, rules: [],
    }),
    gitContributors: async () => contributors,
    gitHistoryPage: async () => ({ commits: [], next_offset: 0, has_more: false }),
    storage: async () => ({ total_bytes: 824000000, state_bytes: 87000000, context_bytes: 302000000,
      sandbox_bytes: 260000000, artifact_bytes: 0, archive_bytes: 170000000, orphan_bytes: 5000000, projects: [] }),
  })
  const state: DesktopChatGPTState = { url: 'https://chatgpt.com/', title: 'ChatGPT', loading: false, canGoBack: false, canGoForward: false, authenticated: true, supervisorId: 'supervisor-1' }
  const done = async () => ({ ok: true })
  const subscribe = () => () => {}
  Object.assign(window.wharnessDesktop!, { cliUsage: {
    accounts: async () => ['default'],
    read: async (engine: string, accountId: string) => ({ engine, accountId, loggedIn: false, today: 0, last7d: 0, last30d: 0, days: [], scannedFiles: 0, truncated: false }),
  }, chatgpt: {
    state: async () => state, navigate: async () => state, show: done, hide: done, setBounds: done, reload: done,
    onState: subscribe, onExternalAuth: subscribe, onAuthComplete: subscribe, onAuthError: subscribe, onPlanDownloaded: subscribe,
    onPlanDownloadError: subscribe, onBundleDownloadError: subscribe, onActivity: subscribe, subscribeMirror: subscribe, mirrorInput: done,
  } })
}
