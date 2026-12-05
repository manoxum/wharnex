import { useState } from 'react'
import type { AppConfig } from '../../../types'
import { isDesktop } from '../../../lib/desktop/bridge/desktop'
import { loadWorkspaceDirectory, type BootstrapLaunchOptions } from '../../../lib/chat/history/workspaceMemory'
import { IconButton } from '../../presentation/workbench'
import { ThemeToggle } from '../../presentation/chrome/ThemeToggle'
import { SignalCore } from '../../presentation/chrome/SignalCore'
import { WorkspaceSkeleton } from '../../presentation/chrome/Skeleton'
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
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1320px] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-whx-border-soft pb-3">
        <div className="flex items-center gap-3"><SignalCore size="large" decorative/><div className="grid gap-0.5"><strong className="text-base font-semibold">Wharnex</strong><span className="text-whx-caption text-whx-faint">Your development workspace</span></div></div>
        <div className="flex items-center gap-2"><ThemeToggle/><IconButton icon="settings" label="Global settings" onClick={() => { setLocalError(''); setSettingsOpen(true) }}/></div>
      </header>
      {restoring ? <WorkspaceSkeleton/> : <>
        <div className="flex shrink-0 items-center justify-between gap-4"><div className="grid gap-1"><h1 className="!m-0 !text-lg !font-semibold">Projects</h1><p className="!m-0 text-whx-label text-whx-faint">Pick up where you left off, or start something new.</p></div>{config?.model && <span className="sr-only">{config.model}</span>}</div>
        {(error || localError) && <div role="alert" className="rounded-lg border border-whx-danger/30 bg-whx-danger/5 p-3 text-whx-label text-whx-danger">{localError || error}</div>}
        <div data-project-layout={mode === 'open' ? 'catalogue' : 'setup'} className={`grid min-h-0 min-w-0 flex-1 gap-4 ${mode === 'open' ? 'grid-rows-[auto_minmax(0,1fr)]' : 'grid-rows-[minmax(0,1fr)_minmax(0,1fr)] min-[980px]:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.15fr)] min-[980px]:grid-rows-[minmax(0,1fr)]'}`}>
          <section className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-whx-border bg-whx-surface ${mode === 'open' ? '' : 'min-[980px]:order-2'}`} aria-label="Project setup">
            <BootstrapQuickStart mode={mode} onOpen={() => activate('open')} onCreate={() => activate('create')} onClone={() => activate('clone')}/>
            <div className="min-h-0 overflow-y-auto overscroll-contain" hidden={mode !== 'open'}><OpenProject busy={working} onBrowse={() => void browse(true)}/></div>
            {visited.create && <div className="min-h-0 overflow-y-auto overscroll-contain" hidden={mode !== 'create'}><CreateProject parent={parent} onBrowse={() => void browse(false)} busy={working} onCreate={onCreate} onBootstrap={onBootstrap}/></div>}
            {visited.clone && <div className="min-h-0 overflow-y-auto overscroll-contain" hidden={mode !== 'clone'}><CloneProject parent={parent} onBrowse={() => void browse(false)} busy={working} onClone={onClone} onStart={onStart}/></div>}
          </section>
          <BootstrapRecentProjects layout={mode === 'open' ? 'catalogue' : 'sidebar'} projects={history.projects} busy={working} desktop={isDesktop()} onOpen={path => void history.open(path)} onForget={history.forget} onLogo={path => void history.logo(path)} onAskLogo={path => void history.askLogo(path)} onDelete={path => void history.trash(path)}/>
        </div>
      </>}
    </div>
    {picker}
    {settingsOpen && <ProjectSettings onClose={() => { setSettingsOpen(false); const workspace = loadWorkspaceDirectory(); if (workspace) setParent(workspace) }} onError={setLocalError}/>}
  </main>
}
function parentDirectory(projectPath: string) { const parts = projectPath.split(/[\\/]/); parts.pop(); return parts.join(projectPath.includes('\\') ? '\\' : '/') }
