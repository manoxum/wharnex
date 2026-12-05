import { api } from '../../../src/lib/transport/http/api'
import { session, projectPath } from '../catalog'
import type { ExecutionPlan } from '../../../src/types'

export const archiveChats = [
  { id: 'archive-1', sessionId: session.id, title: 'Preparar o lançamento do Atlas', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-03T15:00:00Z', archivedAt: '2026-12-03T15:00:00Z', chatgptUrl: 'https://chatgpt.com/c/fixture' },
  { id: 'archive-2', sessionId: session.id, title: 'Simplificar o fluxo de autenticação', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T12:00:00Z', archivedAt: '2026-12-02T12:00:00Z' },
]
export const designPlan: ExecutionPlan = {
  protocol: 'harness.execution/v1', plan_id: 'plan-atlas-design', request_id: 'req-atlas-design', status: 'ready', summary: 'Unificar a experiência das ferramentas', risk: 'low', requires_approval: true,
  document: '## Objetivo\n\nTornar a navegação e a revisão consistentes em todas as ferramentas.\n\n### Verificação\n\nPreservar os fluxos existentes e validar os componentes em temas claro e escuro.',
  operations: [{ type: 'command', command: { argv: ['npm', 'run', 'typecheck'], cwd: '.', timeout_seconds: 120, network: false } }],
  verification: [{ argv: ['npm', 'test', '--', '--run'], cwd: '.', timeout_seconds: 120, network: false }],
}
export function installToolCatalog() {
  const gitOverview = api.gitOverview
  Object.assign(api, { gitOverview: async (...args: Parameters<typeof api.gitOverview>) => ({ ...(await gitOverview(...args)), working: { clean: false, stageable_count: 3, files: [
    { path: 'src/components/Workbench.tsx', kind: 'change', status: ' M', additions: 42, deletions: 18 },
    { path: 'src/styles/theme.css', kind: 'change', status: ' M', additions: 16, deletions: 8 },
    { path: 'src/components/Workbench.test.tsx', kind: 'change', status: '??', additions: 24, deletions: 0 },
  ] } }) })
  const state = {
    instance_id: 'design-fixture', desired_workers: 3, configured_workers: 3, desired_supervisors: 6, configured_supervisors: 6,
    policies: { auto_scale: false, keep_flowing_global: false, keep_flowing_workers: [], auto_scaled_workers: 0 },
    scheduler: { running: true, backend_reachable: true }, provider: { paused: false, provider: 'chatgpt' },
    queue: { counts: { PENDING: 2 }, due: 2, scheduled: 1 }, memory: { available: true, total_workers_bytes: 402653184, total_supervisors_bytes: 536870912, total_agents_bytes: 939524096, desktop_bytes: 268435456, total_bytes: 1207959552 },
    agents: [
      { id: 'supervisor-1', label: 'Supervisor 1', role: 'supervisor', status: 'running', project_id: projectPath, chat_id: 'active-chat', occupied: true, binding_hold: 'expected-bundle', error: '', browser: { available: true, web_contents_id: 1, title: 'Atlas', loading: false }, memory: { available: true, rss_bytes: 134217728 } },
      { id: 'worker-1', label: 'Worker 1', role: 'worker', status: 'idle', chat_id: '', error: '', browser: { available: true, web_contents_id: 2, loading: false }, memory: { available: true, rss_bytes: 100663296 } },
      { id: 'worker-2', label: 'Worker 2', role: 'worker', status: 'running', project_id: '/workspace/orion', occupied: true, chat_id: 'private-chat', error: '', browser: { available: true, web_contents_id: 3, loading: false }, memory: { available: true, rss_bytes: 167772160 } },
    ],
  } as unknown as DesktopAgentRuntimeState
  Object.assign(window.wharnessDesktop!, { agents: { state: async () => state, onState: () => () => {} } })
  Object.assign(api, {
    projectKnowledgeCatalog: async () => ({ catalog: { project_path: projectPath, revision: 2, entries: [{ id: 'architecture', category: 'product_domain', version: 2, content: '# Arquitetura do Atlas\n\nO editor e o terminal preservam o contexto do projeto.', updated_at: '2026-12-04T10:00:00Z' }] } }),
    dockerOverview: async () => ({
      compose_projects: [{ name: 'atlas', container_count: 2, running_count: 1, error_count: 1, redeploy_available: true, config_files: [], services: [] }],
      containers: [
        { id: 'web-001', name: 'atlas-web', image: 'atlas/web:latest', state: 'running', condition: 'running', status: 'Up 2 hours', ports: '8080 → 80/tcp', networks: 'atlas_default', compose_project: 'atlas', compose_service: 'web' },
        { id: 'worker-001', name: 'atlas-worker', image: 'atlas/worker:latest', state: 'exited', condition: 'error', status: 'Exited (1)', compose_project: 'atlas', compose_service: 'worker', error: 'Connection refused' },
      ],
      images: [{ id: 'img-1', repository: 'atlas/web', tag: 'latest', size: '142 MB', in_use: true, container_count: 1 }],
      volumes: [{ name: 'atlas_data', driver: 'local', in_use: true, container_count: 1 }], networks: [{ name: 'atlas_default', id: 'net-1', driver: 'bridge', in_use: true, container_count: 2 }], refreshed_at: '2026-12-04T10:00:00Z',
    }),
    dockerContainerLogs: async () => ({ content: '2026-12-04T10:00:00Z INFO Listening on port 8080\n2026-12-04T10:01:00Z WARN Retrying connection\n2026-12-04T10:01:01Z ERROR Connection refused' }),
    executionErrors: async () => ({ errors: [{ id: 'error-1', status: 'open', error: 'O argumento não corresponde ao tipo esperado', cause: 'A função recebe um número, mas o chamador fornece texto.', failure_kind: 'typecheck', chat_id: 'active-chat', plan_id: designPlan.plan_id, request_id: designPlan.request_id, occurred_at: '2026-12-04T10:00:00Z', logs: [{ kind: 'command', argv: ['npm', 'run', 'typecheck'], stderr: 'src/app.ts:12 — Type string is not assignable to number.', exit_code: 2 }] }] }),
  })
}
