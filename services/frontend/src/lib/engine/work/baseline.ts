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
    // Heads are independent reads; fetching them together keeps a multi-repository send from waiting serially.
    const available = entries.slice(0, 32).filter((entry) => entry.repository.available && entry.overview)
    const heads = await Promise.all(available.map((entry) => api.gitHead(sessionId, entry.repository.path)))
    const repositories: CliBaseline['repositories'] = available.map((entry, index) => ({
      path: entry.repository.path, label: entry.repository.label, head: heads[index].commit_sha,
      dirty: entry.overview!.working.files.slice(0, 1000).map((file) => file.path) }))
    setCliBaseline(scope, { at: Date.now(), repositories, ...(entries.length > 32 ? { error: 'A comparação foi limitada a 32 repositórios.' } : {}) })
  } catch { setCliBaseline(scope, { at: Date.now(), repositories: [], error: 'Não foi possível obter a referência Git inicial deste ciclo.' }) }
}
