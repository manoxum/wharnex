import { createRoot } from 'react-dom/client'
import { GitUnpushedSection } from '../../../src/components/git/history/GitUnpushedSection'
import { api } from '../../../src/lib/transport/http/api'
import { setLocalePreference } from '../../../src/lib/workspace/localization'
import { applyUIPreferences } from '../../../src/lib/workspace/preferences/uiPreferences'
import '../../../src/styles/index.css'

setLocalePreference('pt')
applyUIPreferences({ theme: 'jetbrains-darcula', scale: 1 })
api.gitUnpushed = async () => ({ branch: 'main', has_upstream: true, upstream: 'origin/main', remote: 'origin', commits: [3, 2, 1].map(id => ({
  sha: String(id), short_sha: `abc123${id}`, subject: `Alteração ${id}`, author_name: 'Dev', author_email: 'dev@example.test', committed_at: '2026-12-08T10:00:00Z', parents: [], wharnex: false, merge: false, pushed: false, additions: 5, deletions: 0,
})) })
createRoot(document.getElementById('root')!).render(<main className="flex h-screen flex-col bg-whx-bg p-3 text-whx-text"><GitUnpushedSection sessionId="preview" repository="" disabled={false} fillContainer remotes={[{ name: 'origin', url: 'https://example.test/repo' }]} onFullPush={async () => undefined} onSelectedPush={async () => undefined}/></main>)
