import { api } from '../../transport/http/api'
import { loadGitProjectOverviews } from '../../git/workflow/gitProjectOverview'
import type { GitOverview } from '../../../types'
import type { CliBaseline } from './baseline'
export type ReviewRepository = { path: string; label: string; files: GitOverview['working']['files']; committed?: { diff: string; truncated: boolean; from: string; to: string }; beforeDirty: string[]; error?: string }
/** Every patch comes from the existing read-only Git surface, never from model-authored prose. */
export async function loadCliReview(sessionId: string, baseline?: CliBaseline): Promise<ReviewRepository[]> {
  const { root, entries } = await loadGitProjectOverviews(sessionId)
  if (!root.available) throw new Error(root.unavailable || 'Este projeto não tem um repositório Git disponível.')
  const result: ReviewRepository[] = []
  for (const entry of entries.slice(0, 32)) {
    const saved = baseline?.repositories.find((repository) => repository.path === entry.repository.path)
    const item: ReviewRepository = { path: entry.repository.path, label: entry.repository.label, files: entry.overview?.working.files || [], beforeDirty: saved?.dirty || [], error: entry.error || entry.repository.unavailable }
    if (baseline && !saved?.head && !item.error) item.error = 'Sem referência inicial para comparar commits neste repositório; a lista representa o worktree atual.'
    if (saved?.head && /^[a-f0-9]{40,64}$/i.test(saved.head) && entry.repository.available) {
      try {
        const head = await api.gitHead(sessionId, item.path)
        if (head.commit_sha && head.commit_sha !== saved.head) {
          const compared = await api.gitPreview(sessionId, { operation: 'merge', repository: item.path, base_ref: saved.head, ref: head.commit_sha })
          item.committed = { diff: compared.diff, truncated: Boolean(compared.truncated), from: compared.from_sha || saved.head, to: compared.to_sha || head.commit_sha }
        }
      } catch { item.error = 'Não foi possível comparar a referência inicial com o HEAD atual.' }
    }
    result.push(item)
  }
  return result
}
