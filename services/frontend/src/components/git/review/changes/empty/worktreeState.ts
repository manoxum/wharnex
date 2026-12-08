import { currentBranch, repositoryOutgoing, type GitRepositoryOverviewEntry } from '../../../../../lib/git/workflow/gitProjectOverview'

/** An empty file list alone does not establish that every worktree is clean. */
export function worktreeState(entries: GitRepositoryOverviewEntry[]) {
  const root = entries.find(entry => entry.repository.root)?.overview
  const branch = currentBranch(root)
  const unavailable = !entries.length || entries.some(entry => entry.error || !entry.repository.available || !entry.overview?.available)
  const operation = entries.some(entry => entry.overview?.conflict || entry.overview?.in_progress)
  const incomplete = entries.some(entry => entry.overview && (!entry.overview.working.clean || entry.overview.working.files.length > 0))
  return {
    kind: unavailable ? 'unavailable' : operation ? 'operation' : incomplete ? 'incomplete' : 'clean',
    branch: root?.detached ? 'HEAD' : branch?.name || root?.current_branch,
    upstream: branch?.has_upstream && !branch.gone ? branch.upstream : undefined,
    outgoing: entries.reduce((sum, entry) => sum + repositoryOutgoing(entry), 0),
    incoming: entries.reduce((sum, entry) => {
      const current = currentBranch(entry.overview)
      return sum + (current?.has_upstream && !current.gone ? current.behind : 0)
    }, 0),
    latest: root?.commits[0],
  }
}
