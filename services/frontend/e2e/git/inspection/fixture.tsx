import { applyUIPreferences } from '../../../src/lib/workspace/preferences/uiPreferences'
import { createRoot } from 'react-dom/client'
import { GitDrawer } from '../../../src/components/git/review/GitDrawer'
import { api } from '../../../src/lib/transport/http/api'
import { setLocalePreference } from '../../../src/lib/workspace/localization'
import type { GitOverview, GitRepository, Session } from '../../../src/types'
import '../../../src/styles/index.css'

setLocalePreference(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'pt')
applyUIPreferences({ theme: 'jetbrains-darcula', scale: 1 })
const session = { id: 'git-inspection', project_path: '/workspace/demo', state: 'ready' } as Session
const repositories: GitRepository[] = ['', 'services/frontend', 'services/backend'].map(path => ({ path, label: path || 'Superprojeto', root: !path, depth: path ? 1 : 0, available: true, initialized: true, detached: false }))
const commits = (path: string) => Array.from({ length: 12 }, (_, i) => ({ sha: `abc${i}`, short_sha: `abc${i}`, subject: `${path || 'project'}: ${i ? 'improve workbench navigation' : 'compact repository review'}`, author_name: 'Ana Costa', author_email: 'ana@example.test', committed_at: '2026-12-07T10:00:00Z', parents: i < 11 ? [`abc${i + 1}`] : [], wharnex: false, merge: false, pushed: i > 1, additions: 12, deletions: 3 }))
function overview(path: string): GitOverview {
  return { project_path: '/workspace/demo', repository: path, repositories, available: true, current_branch: 'main', commit_mode: 'manual', conflict_strategy: 'user_decide', has_identity: true, detached: false, project_version: 'v1.0.33',
    branches: [
      { name: 'main', current: true, commit_sha: 'abc0', subject: 'Compact repository review', upstream: 'origin/main', has_upstream: true, ahead: 2, behind: 0 },
      { name: 'feature/navigation', current: false, commit_sha: 'abc1', subject: 'Improve keyboard navigation', has_upstream: false, ahead: 0, behind: 0 },
      { name: 'origin/main', remote: 'origin', current: false, commit_sha: 'abc2', subject: 'Shared workbench controls', has_upstream: false, ahead: 0, behind: 0 },
    ], remotes: [{ name: 'origin', url: 'https://example.test/project.git' }], tags: [{ name: 'v1.0.32', commit_sha: 'abc123456789', created_at: '2026-12-06T10:00:00Z' }], commits: commits(path), pending: [], working: { clean: true, stageable_count: 0, files: [] } }
}
api.gitOverview = async (_id, path = '') => overview(path)
api.gitHead = async () => ({ current_branch: 'main', detached: false, commit_sha: 'abc0' })
api.gitUnpushed = async () => ({ branch: 'main', has_upstream: true, upstream: 'origin/main', commits: [] })
api.gitMergeCandidates = async (_id, target) => overview('').branches.filter(branch => branch.name !== target).map(branch => ({ ...branch, unmerged_commits: 2 }))
api.gitHistoryPage = async (_id, _refs, _all, _offset, _limit, path = '') => ({ commits: commits(path), next_offset: 12, has_more: false })
api.gitContributors = async (_id, path = '') => ({ total_commits: 137, truncated: false,
  weeks: Array.from({ length: 52 }, (_, i) => ({ started_at: new Date(Date.UTC(2026, 0, 5 + i * 7)).toISOString(), commits: (i * 7) % 13, additions: 20, deletions: 3 })),
  days: Array.from({ length: 70 }, (_, i) => ({ started_at: new Date(Date.UTC(2026, 9, 1 + i)).toISOString(), commits: i % 5, additions: 12, deletions: 2 })),
  contributors: ['Ana Costa', 'Bruno Lima', 'Wharnex'].map((name, i) => ({ name: path ? `${name} (${path})` : name, email: `dev${i}@example.test`, commits: 67 - i * 20, additions: 21433, deletions: 3135, first_commit_at: '2026-01-05T10:00:00Z', last_commit_at: '2026-12-07T10:00:00Z', weekly_commits: Array.from({ length: 52 }, (_, j) => (j * (i + 1)) % 7) })) })
createRoot(document.getElementById('root')!).render(<main className="h-screen bg-whx-bg p-3 text-whx-text"><GitDrawer session={session} busy={false} onClose={() => undefined}/></main>)
