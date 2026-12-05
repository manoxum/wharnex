import { useEffect, useState } from 'react'
import type { AppConfig } from '../../../types'
import { isDesktop } from '../../../lib/desktop/bridge/desktop'
import { loadWorkspaceDirectory, type BootstrapLaunchOptions } from '../../../lib/chat/history/workspaceMemory'
import { IconButton } from '../../presentation/workbench'
import { ThemeToggle } from '../../presentation/chrome/ThemeToggle'
import { ProjectHomeSkeleton } from '../../presentation/chrome/Skeleton'
import { ProjectSettings } from '../../project/settings/ProjectSettings'
import { BootstrapQuickStart, BootstrapRecentProjects, CreateProject, CloneProject, OpenProject, useFolderPicker, useRecentProjectActions } from './home'

type SetupMode = 'open' | 'create' | 'clone'
export function Bootstrap({ config, busy, error, recent, restoring, onStart, onCreate, onClone, onBootstrap, onRecentChanged }: {
  config?: AppConfig; busy: boolean; error?: string; recent: string[]; restoring: boolean
  onStart: (path: string) => Promise<void>
  onCreate: (parentPath: string, name: string) => Promise<void>
  onClone: (repositoryURL: string, parentPath: string, directory: string) => Promise<void>
  onBootstrap?: (parentPath: string, name: string, prompt: string, options: BootstrapLaunchOptions) => Promise<void>
  onRecentChanged?: () => void
}) {
  const [loaded, setLoaded] = useState(!restoring)
  useEffect(() => { if (!restoring) setLoaded(true) }, [restoring])
  const initialLoading = restoring && !loaded
  const [mode, setMode] = useState<SetupMode>('open')
  const [visited, setVisited] = useState({ create: false, clone: false })
  const [parent, setParent] = useState(() => loadWorkspaceDirectory() || parentDirectory(recent[0] || ''))
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [localError, setLocalError] = useState('')
  const [picking, setPicking] = useState(false)
  const { choose, picker } = useFolderPicker()
  const history = useRecentProjectActions(recent, onStart, onRecentChanged)
  async function browse(open: boolean) {
    setPicking(true); setLocalError('')
    try {
      const path = await choose(open ? 'Choose project folder' : 'Choose project location', parent || loadWorkspaceDirectory())
      if (path) { if (open) await onStart(path); else setParent(path) }
    } catch (reason) { setLocalError(reason instanceof Error ? reason.message : 'Could not select a folder') }
    finally { setPicking(false) }
  }
  function activate(next: SetupMode) {
    setMode(next); setLocalError('')
    if (next !== 'open') setVisited(current => ({ ...current, [next]: true }))
  }
  const working = busy || picking
  return <main className="flex h-full min-h-0 flex-col overflow-hidden bg-whx-bg text-whx-text" aria-label="Project home">
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[760px] flex-col gap-2 p-3">
      {initialLoading ? <ProjectHomeSkeleton/> : <>
        <h1 className="sr-only">Projects</h1>{config?.model && <span className="sr-only">{config.model}</span>}
        {working && !initialLoading && <span role="status" className="text-whx-caption text-whx-faint">Preparing project…</span>}
        {(error || localError) && <div role="alert" className="rounded-lg border border-whx-danger/30 bg-whx-danger/5 p-3 text-whx-label text-whx-danger">{localError || error}</div>}
        <div data-project-layout={mode === 'open' ? 'catalogue' : 'setup'} className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
          <section className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-whx-border bg-whx-surface ${mode === 'open' ? 'shrink-0' : 'flex-1'}`} aria-label="Project setup">
            <BootstrapQuickStart mode={mode} onOpen={() => activate('open')} onCreate={() => activate('create')} onClone={() => activate('clone')}/>
            <div className="min-h-0 overflow-y-auto overscroll-contain" hidden={mode !== 'open'}><OpenProject busy={working} onBrowse={() => void browse(true)}/></div>
            {visited.create && <div className="min-h-0 overflow-y-auto overscroll-contain" hidden={mode !== 'create'}><CreateProject parent={parent} onBrowse={() => void browse(false)} busy={working} onCreate={onCreate} onBootstrap={onBootstrap}/></div>}
            {visited.clone && <div className="min-h-0 overflow-y-auto overscroll-contain" hidden={mode !== 'clone'}><CloneProject parent={parent} onBrowse={() => void browse(false)} busy={working} onClone={onClone} onStart={onStart}/></div>}
          </section>
          <div className="flex min-h-0 flex-1 flex-col [&>aside]:flex-1 [&[hidden]]:!hidden" hidden={mode !== 'open'}><BootstrapRecentProjects layout={mode === 'open' ? 'catalogue' : 'sidebar'} projects={history.projects} busy={working} desktop={isDesktop()} onOpen={path => void history.open(path)} onForget={history.forget} onLogo={path => void history.logo(path)} onAskLogo={path => void history.askLogo(path)} onDelete={path => void history.trash(path)}/></div>
        </div>
      </>}
      <footer className="flex shrink-0 items-center justify-end gap-1 border-t border-whx-border-soft pt-1"><ThemeToggle/><IconButton icon="settings" label="Global settings" onClick={() => { setLocalError(''); setSettingsOpen(true) }}/></footer>
    </div>
    {picker}
    {settingsOpen && <ProjectSettings onClose={() => { setSettingsOpen(false); const workspace = loadWorkspaceDirectory(); if (workspace) setParent(workspace) }} onError={setLocalError}/>}
  </main>
}
function parentDirectory(projectPath: string) { const parts = projectPath.split(/[\\/]/); parts.pop(); return parts.join(projectPath.includes('\\') ? '\\' : '/') }
