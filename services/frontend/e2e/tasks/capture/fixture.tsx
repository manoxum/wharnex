import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ProjectTodoPanel } from '../../../src/components/project/tasks/ProjectTodoPanel'
import { PanelActionsTarget } from '../../../src/components/presentation/workbench/chrome'
import { api } from '../../../src/lib/transport/http/api'
import { applyUIPreferences } from '../../../src/lib/workspace/preferences/uiPreferences'
import { setLocalePreference } from '../../../src/lib/workspace/localization'
import { session } from '../../workbench/catalog'
import type { ProjectTodo } from '../../../src/types'
import '../../../src/styles/index.css'

setLocalePreference('pt')
applyUIPreferences({ theme: 'jetbrains-darcula', scale: 1 })
let tasks: ProjectTodo[] = []
Object.assign(api, {
  projectTodos: async () => ({ todos: tasks }),
  createProjectTodo: async (_id: string, input: { body: string }) => {
    const todo: ProjectTodo = { id: 'new-task', project_path: session.project_path, body: input.body, status: 'open', classification_status: 'queued', created_at: '2026-12-08T10:00:00Z', updated_at: '2026-12-08T10:00:00Z' }
    tasks = [todo, ...tasks]
    return todo
  },
  knownProjects: async () => ({ projects: [] }), chatFiles: async () => ({ files: [] }), managedArtifacts: async () => ({ artifacts: [] }),
})
export function Fixture() {
  const [target, setTarget] = useState<HTMLDivElement | null>(null)
  return <main className="flex h-screen flex-col bg-whx-bg p-3 text-whx-text">
    <div ref={setTarget} className="flex shrink-0 justify-end"/>
    <div className="min-h-0 flex-1"><PanelActionsTarget.Provider value={target}><ProjectTodoPanel session={session} chatProps={{ engine: 'codex', resolvedEngine: 'codex', cliHold: { reason: 'quota' }, onBeforeSend: async () => { throw new Error('Task must not submit an active CLI chat') } } as never} onClose={() => undefined} onError={message => { document.querySelector('#error')!.textContent = message }}/></PanelActionsTarget.Provider></div>
    <output id="error" role="alert"/>
  </main>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
