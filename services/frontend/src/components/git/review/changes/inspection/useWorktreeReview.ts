import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../../lib/transport/http/api'
import { repositoryLabel, type GitRepositoryOverviewEntry } from '../../../../../lib/git/workflow/gitProjectOverview'
import { formatMessage } from '../../../../../lib/workspace/localization'
import type { WorktreeDiffState } from '../WorktreeDiffModal'

export function useWorktreeReview(sessionId: string, entries: GitRepositoryOverviewEntry[], report: (cause: unknown) => void) {
  const [state, setState] = useState<WorktreeDiffState | null>(null)
  const current = useRef(entries)
  current.current = entries
  const request = useRef(0)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false; request.current += 1 } }, [])
  useEffect(() => {
    setState(previous => previous && !entries.some(entry => entry.repository.path === previous.initialTarget.repository && entry.overview?.working.files.some(file => file.path === previous.initialTarget.file.path)) ? null : previous)
  }, [entries])

  async function open(repository: string, path: string) {
    const id = ++request.current
    try {
      const targets = current.current.flatMap(entry => (entry.overview?.working.files || []).map(file => ({ repository: entry.repository.path, repositoryLabel: repositoryLabel(entry), file })))
      const initialTarget = targets.find(target => target.repository === repository && target.file.path === path)
      if (!initialTarget) throw new Error(formatMessage('Não foi possível localizar {path} no worktree atual.', { path }))
      const initialFile = await api.gitFileDiff(sessionId, path, repository)
      if (!alive.current || id !== request.current || !current.current.some(entry => entry.repository.path === repository && entry.overview?.working.files.some(file => file.path === path))) return
      setState({ initialFile, initialTarget, targets })
    } catch (cause) { if (alive.current && id === request.current) report(cause) }
  }
  function close() { request.current += 1; setState(null) }
  return { state, open, close }
}
