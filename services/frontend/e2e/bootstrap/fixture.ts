import type { Page } from '@playwright/test'

export function sessionFixture(path = '/tmp/demo', id = 'ses_test') {
  return { id, project_path: path, state: 'ready', execution_mode: 'protected', automation_mode: 'manual', chat_transport_mode: 'manual', created_at: '2026-12-08T10:00:00Z',
    context: { id: 'ctx_test', manifest: { id: 'ctx_test', project_root: path, sha256: 'abcdef1234567890', files: [{ path: 'hello.txt', size: 4, sha256: 'x' }], excluded: [], text_truncated: false } } }
}

export const planFixture = { protocol: 'harness.execution/v1', plan_id: 'p1', request_id: 'req_test', status: 'ready', summary: 'Atualiza hello.txt', risk: 'low', requires_approval: false, operations: [], verification: [] }

export async function installSessionFixture(page: Page, session = sessionFixture()) {
  await page.addInitScript(path => {
    localStorage.setItem('wharnex.interface-language.v1', 'pt')
    localStorage.setItem('kernl.workspace.automation-mode.v1:' + path, 'manual')
  }, session.project_path)
  const creates: string[] = []
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    const method = route.request().method()
    let body: unknown = { ...session, items: [], files: [], artifacts: [], chats: [], tasks: [], sessions: [], projects: [], models: [], entries: [], records: [] }
    if (path === '/api/config') body = { planner: 'manual', sandbox: 'docker', model: 'fixture-model', api_configured: false, chatgpt_web_embed: false }
    if (path === '/api/projects/folders') body = { path: session.project_path, home: '/tmp', parent: '/tmp', entries: [], truncated: false }
    if (path === '/api/sessions' && method === 'POST') { creates.push(route.request().postData() || ''); body = session }
    if (path === `/api/sessions/${session.id}`) body = session
    if (path.endsWith('/file')) body = { path: 'hello.txt', content: 'ola\n', sha256: 'fixture-sha', size: 4 }
    if (path.endsWith('/files')) body = { files: [{ path: 'hello.txt', name: 'hello.txt', kind: 'file', size: 4 }] }
    if (path.endsWith('/events')) { await route.fulfill({ status: 200, contentType: 'text/event-stream', body: '' }); return }
    if (path.endsWith('/manual-plan')) body = { ...session, state: 'planned', last_request_id: 'req_test', plan: planFixture, policy: { allowed: true, requires_approval: false, risk: 'low', reasons: [] } }
    if (path.endsWith('/messages')) body = { session: { ...session, state: 'awaiting_plan', last_request_id: 'req_test', last_manual_prompt: 'PROMPT MANUAL req_test' }, manual_prompt: 'PROMPT MANUAL req_test' }
    if (path.startsWith('/api/workspace-chats/') && method === 'PUT') body = route.request().postDataJSON()
    await route.fulfill({ json: body })
  })
  return { creates }
}
