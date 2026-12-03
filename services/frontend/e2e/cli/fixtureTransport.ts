import type { NativeWork } from '../../src/lib/engine/work'
import type { GitOverview } from '../../src/types'
import { setCliBaseline } from '../../src/lib/engine/work/store'
import { api } from '../../src/lib/transport/http/api'
import type { CliUsageSnapshot } from '../../src/lib/transport/http/api'

export function installFixtureTransport() {
  const usageByEngine = new Map<string, CliUsageSnapshot | null>()
  window.addEventListener('fixture-cli-usage', (event) => {
    const { engine, usage } = (event as CustomEvent<{ engine: string; usage: CliUsageSnapshot | null }>).detail
    usageByEngine.set(engine, usage)
    window.dispatchEvent(new Event('focus'))
  })
  const workByEngine = new Map<string, NativeWork>()
  window.addEventListener('fixture-native-work', (event) => {
    const detail = (event as CustomEvent<{ engine: 'codex' | 'claude'; work: NativeWork; baseline?: boolean }>).detail
    workByEngine.set(detail.engine, detail.work)
    if (detail.baseline) setCliBaseline({ chatId: detail.engine === 'codex' ? 'a' : 'b', engine: detail.engine }, { at: 1, repositories: [{ path: '', label: 'Superprojeto', head: '1'.repeat(40), dirty: ['already.ts'] }] })
    window.dispatchEvent(new Event('focus'))
  })
  const git: GitOverview = { project_path: '/fixture/wharnex', repository: '', repositories: [], available: true, commit_mode: 'auto', detached: false, has_identity: true,
    branches: [], remotes: [], tags: [], commits: [], pending: [], working: { clean: false, stageable_count: 1, files: [{ path: 'current.ts', kind: 'change', status: 'modified', additions: 1, deletions: 1 }] } }
  api.gitOverview = async () => git
  api.gitHead = async () => ({ detached: false, commit_sha: '2'.repeat(40) })
  api.gitPreview = async () => ({ operation: 'merge', repository: '', from_label: 'before', to_label: 'after', from_sha: '1'.repeat(40), to_sha: '2'.repeat(40), diff: 'diff --git a/committed.ts b/committed.ts\n--- a/committed.ts\n+++ b/committed.ts\n@@ -1 +1 @@\n-before\n+after\n' })
  api.gitFileDiff = async (_session, path) => ({ path, diff: `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-before\n+after\n` })
  api.readFile = async (_session, path) => ({ path, content: 'after\n', sha256: '', size: 6, language: 'typescript' })

  api.openTerminal = async (_session, input) => ({ terminal_id: input.terminal_id || 'pty', target: 'host' })
  api.cliUsage = async (_session, query) => ({ usage: usageByEngine.has(query.engine) ? usageByEngine.get(query.engine)! : { engine: query.engine === 'claude' ? 'claude' : 'codex', context_tokens: 61000,
    context_window: 100000, cache_read_tokens: 0, cache_ttl_seconds: 0 } })
  api.resizeTerminal = async () => undefined
  api.terminalInput = async (_session, _terminal, data) => {
    const output = document.getElementById('terminal-input')
    if (output) output.textContent += data
  }
  class Socket {
    onopen: (() => void) | null = null
    onmessage: ((event: { data: string }) => void) | null = null
    onclose: (() => void) | null = null
    closed = false
    signal = (event: Event) => {
      const frame = (event as CustomEvent<{ name: string; data: string }>).detail
      if (frame.name === this.name && !this.closed) this.emit({ type: 'output', data: frame.data })
    }
    name: string
    constructor(url: string) {
      const name = url.includes('ses-a') ? 'A' : 'B'
      this.name = name
      window.addEventListener('fixture-cli-frame', this.signal)
      window.setTimeout(() => {
        if (this.closed) return
        this.onopen?.()
        this.emit({ type: 'ready' })
        this.emit({ type: 'output', data: Array.from({ length: 180 }, (_, index) => `${name} history line ${String(index).padStart(3, '0')}\r\n`).join('') })
      }, 80)
    }
    emit(frame: unknown) { this.onmessage?.({ data: JSON.stringify(frame) }) }
    close() { this.closed = true; window.removeEventListener('fixture-cli-frame', this.signal) }
  }
  window.WebSocket = Socket as never
  window.wharnessDesktop = { cliUsage: {
    accounts: async () => [],
    subagents: async (query: { engine: string; agentId?: string; sessionId: string }) => ({
      observedAt: Date.now(), truncated: false, ...(workByEngine.has(query.engine) ? { work: workByEngine.get(query.engine) } : {}),
      agents: [{ id: 'agent-one', parentId: query.sessionId, name: `${query.engine} · Inspect routes`, kind: 'explorer', depth: 1, state: 'working', updatedAt: '', truncated: false }],
      ...(query.agentId ? { transcript: { agentId: query.agentId, truncated: false, messages: [
        { role: 'user', text: 'Inspect the route handlers' }, { role: 'tool_call', tool: 'Read', text: 'routes.ts' },
        { role: 'assistant', text: 'Route inspection is in progress.' },
      ] } } : {}),
    }),
    read: async (engine: string, accountId: string) => ({ engine, accountId, loggedIn: true, days: [], today: 0, last7d: 0, last30d: 0, scannedFiles: 0, truncated: false,
      limits: { primary: { usedPercent: 3, windowMinutes: 300 }, secondary: { usedPercent: 0, windowMinutes: 10080 } } }),
    codexModels: async () => [
      { id: 'gpt-6.1-sol', label: 'GPT-6.1-Sol', isDefault: true, supportedReasoningEfforts: ['low', 'medium', 'high', 'max'] },
      { id: 'gpt-6.2-astra', label: 'GPT-6.2-Astra', supportedReasoningEfforts: ['high', 'max'] },
    ],
  } } as never
}
