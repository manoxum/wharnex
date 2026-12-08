import { createRoot } from 'react-dom/client'
import { DockerServicesPanel } from '../../../src/components/docker/services/DockerServicesPanel'
import { api } from '../../../src/lib/transport/http/api'
import { applyUIPreferences } from '../../../src/lib/workspace/preferences/uiPreferences'
import { setLocalePreference } from '../../../src/lib/workspace/localization'
import type { Session } from '../../../src/types'
import { ManagedPanelChrome } from '../../../src/components/workspace/shell/panels/ManagedPanelChrome'
import '../../../src/styles/index.css'
setLocalePreference(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'pt')
applyUIPreferences({ theme: 'jetbrains-darcula', scale: 1 })
api.dockerOverview = async () => ({
  compose_projects: [
    { name: 'app', container_count: 2, running_count: 1, stopped_count: 1, error_count: 0 },
    { name: 'attention', container_count: 1, running_count: 0, stopped_count: 1, error_count: 0 },
  ],
  containers: [
    { id: 'web', name: 'web', image: 'web:latest', state: 'running', condition: 'running', status: 'Up (healthy)', compose_project: 'app', expected_running: true },
    { id: 'migration', name: 'migration', image: 'migration:latest', state: 'exited', condition: 'completed', status: 'Exited (0)', compose_project: 'app' },
    { id: 'worker', name: 'worker', image: 'worker:latest', state: 'exited', condition: 'stopped', status: 'Exited (0)', compose_project: 'attention', expected_running: true },
  ], images: [{ id: 'img', repository: 'web', tag: 'latest', size: '1 MB' }], volumes: [{ name: 'app_data', driver: 'local' }], networks: [{ id: 'net', name: 'app_default', driver: 'bridge' }], refreshed_at: '2026-12-08T12:00:00Z',
})
api.dockerContainerLogs = async () => ({ container_id: 'web', content: '2026-12-08T12:00:00Z Ready', tail: 300 })
createRoot(document.getElementById('root')!).render(<main className="workspace-root flex h-screen flex-col bg-whx-bg text-whx-text"><aside data-panel-tool="docker" className="agent-drawer workspace-side-drawer flex min-h-0 flex-1 flex-col"><ManagedPanelChrome label="Docker" options={null}><DockerServicesPanel session={{ id: 'visual', project_path: '/workspace' } as Session} onClose={() => undefined} onError={() => undefined}/></ManagedPanelChrome></aside></main>)
