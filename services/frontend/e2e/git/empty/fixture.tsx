import { createRoot } from 'react-dom/client'
import { GitDrawer } from '../../../src/components/git/review/GitDrawer'
import { api } from '../../../src/lib/transport/http/api'
import { applyUIPreferences } from '../../../src/lib/workspace/preferences/uiPreferences'
import { setLocalePreference } from '../../../src/lib/workspace/localization'
import type { GitOverview, GitRepository, Session } from '../../../src/types'
import '../../../src/styles/index.css'

const params = new URLSearchParams(location.search)
setLocalePreference(params.get('lang') === 'pt' ? 'pt' : 'en')
applyUIPreferences({ theme: params.has('light') ? 'jetbrains-light' : 'jetbrains-darcula', scale: 1 })
const session = { id: 'git-empty-review', project_path: '/workspace/atlas', state: 'ready' } as Session
let dirty = false
let outgoing = params.has('pending') ? 2 : 0
const repo = (path: string): GitRepository => ({ path, label: path || 'root', root: !path, depth: path ? 1 : 0, available: !path || !params.has('unavailable'), initialized: true, detached: false })
const inventory = params.has('multi') || params.has('unavailable') ? [repo(''), repo('services/api')] : [repo('')]
const commit = { sha: 'a1b2c3d4e5', short_sha: 'a1b2c3d', subject: 'Refine repository navigation and review', author_name: 'Ana Costa', author_email: 'ana@example.test', committed_at: '2026-12-08T09:00:00Z', parents: [], wharnex: false, merge: false, pushed: true }
function overview(path: string): GitOverview {
  return { project_path: session.project_path, available: true, repository: path, repositories: inventory, commit_mode: 'manual', has_identity: true, current_branch: 'main', detached: false,
    branches: [{ name: 'main', current: true, commit_sha: commit.sha, has_upstream: true, upstream: 'origin/main', ahead: path ? 0 : outgoing, behind: 0 }], remotes: [{ name: 'origin', url: 'https://example.test/atlas.git' }], commits: [commit], tags: [], pending: [],
    working: { clean: !dirty, stageable_count: dirty ? 1 : 0, files: dirty ? [{ path: path ? 'src/handler.ts' : 'src/app.ts', kind: 'change', status: 'modified', additions: 8, deletions: 2 }] : [] } }
}
api.gitOverview = async (_id, path = '') => overview(path)
api.gitHead = async () => ({ current_branch: 'main', commit_sha: commit.sha, detached: false })
api.gitHistoryPage = async () => ({ commits: [commit], next_offset: 1, has_more: false })
api.gitUnpushed = async () => ({ branch: 'main', has_upstream: true, upstream: 'origin/main', remote: 'origin', commits: Array.from({ length: outgoing }, (_, i) => ({ ...commit, sha: `pending${i}`, short_sha: `pending${i}`, subject: `Local change ${i + 1}`, pushed: false })) })
api.gitFileDiff = async (_id, path) => ({ path, diff: `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-old\n+new\n` })

createRoot(document.getElementById('root')!).render(<main className="flex h-screen flex-col bg-whx-bg p-3 text-whx-text">
  <div className="min-h-0 flex-1"><GitDrawer session={session} busy={false} onClose={() => undefined}/></div>
  <div className="flex shrink-0 gap-3 pt-2 text-whx-caption text-whx-faint"><button onClick={() => { dirty = true }}>Simulate file edit</button><button onClick={() => { dirty = false; outgoing = 1 }}>Simulate local commit</button></div>
</main>)
