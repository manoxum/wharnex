import { api } from '../../transport/http/api'
import { loadGitProjectOverviews } from '../../git/workflow/gitProjectOverview'
import type { WorkScope } from './types'
import { readCliWork, setCliBaseline } from './store'
export type CliBaseline = { at: number; repositories: Array<{ path: string; label: string; head?: string; dirty: string[] }>; error?: string }
/** Capture metadata only before sending; Git diff bytes are fetched explicitly when the human opens review. */
export async function ensureCliBaseline(scope: WorkScope, sessionId: string) {
  if (readCliWork(scope).baseline) return
  try {
    const { root, entries } = await loadGitProjectOverviews(sessionId)
    if (!root.available) throw new Error('Git indisponível')
    const repositories: CliBaseline['repositories'] = []
    for (const entry of entries.slice(0, 32)) {
      if (!entry.repository.available || !entry.overview) continue
      const head = await api.gitHead(sessionId, entry.repository.path)
      repositories.push({ path: entry.repository.path, label: entry.repository.label, head: head.commit_sha,
        dirty: entry.overview.working.files.slice(0, 1000).map((file) => file.path) })
    }
    setCliBaseline(scope, { at: Date.now(), repositories, ...(entries.length > 32 ? { error: 'A comparação foi limitada a 32 repositórios.' } : {}) })
  } catch { setCliBaseline(scope, { at: Date.now(), repositories: [], error: 'Não foi possível obter a referência Git inicial deste ciclo.' }) }
}
