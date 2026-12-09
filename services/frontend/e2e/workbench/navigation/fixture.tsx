import { createRoot } from 'react-dom/client'
import { WorkspaceNavigation } from '../../../src/components/workspace/shell/navigation'
import { applyUIPreferences } from '../../../src/lib/workspace/preferences/uiPreferences'
import { setLocalePreference } from '../../../src/lib/workspace/localization'
import '../../../src/styles/index.css'

const params = new URLSearchParams(location.search)
setLocalePreference('en')
applyUIPreferences({ theme: params.get('theme') === 'original' ? 'original' : 'jetbrains-darcula', scale: Number(params.get('scale') || 1) })
createRoot(document.getElementById('root')!).render(<main className="flex h-screen bg-whx-bg">
  <WorkspaceNavigation side="left" deskLabelsVisible tools={['git', 'archive', 'todo', 'agents']} pinnedTools={[]} drawer="" terminalOpen={false}
    pendingCommitCount={2} savedChatCount={Number(params.get('count') || 30)} onToggle={() => undefined} onToggleTerminal={() => undefined}/>
</main>)
