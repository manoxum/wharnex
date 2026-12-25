import { useEffect, useRef, useState } from 'react'
import { desktopBridge } from '../../../../../lib/desktop/bridge/desktop'
import { desktopWindowScope } from '../../../../../lib/project/context/projectBindings'
import { announceHeaderPopover, subscribeOtherHeaderPopover } from '../../../../../lib/desktop/bridge/headerPopover'
import { Button } from '../../../../presentation/workbench'
import { ProjectTrigger } from '../projects/ProjectTrigger'
import { WorkspaceSwitcher } from '../projects'

const WINDOWS_REFRESH_MS = 1500
type ProjectWindow = { windowId: string; projectPath: string; focused: boolean }
export function DesktopProjectPicker({ activity, projects, recent, activeProject, composerTypingProject, busy, onActivate, onUnbind, onOpen, onLink, onForget, onBrowse, onBrowseLink, onNewWindow }: {
  activity?: Record<string, { working?: boolean; terminals?: number }>
  projects: string[]; recent: string[]; activeProject: string; composerTypingProject?: string; busy: boolean
  onActivate: (path: string) => void; onUnbind: (path: string) => void; onOpen?: (path: string) => void; onLink?: (path: string) => void
  onForget?: (path: string) => void; onBrowse?: () => void; onBrowseLink?: () => void; onNewWindow: () => void
}) {
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState({ left: 8, top: 64, width: 220 })
  const [windows, setWindows] = useState<{ currentWindowId: string; items: ProjectWindow[] }>({ currentWindowId: desktopWindowScope(), items: [] })
  const trigger = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null)
  const close = () => { setOpen(false); trigger.current?.focus() }
  useEffect(() => subscribeOtherHeaderPopover('project-list', () => setOpen(false)), [])
  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => { if (event.target instanceof Node && !trigger.current?.contains(event.target) && !panel.current?.contains(event.target)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    const blur = () => setOpen(false)
    window.addEventListener('blur', blur)
    document.addEventListener('pointerdown', outside, true); document.addEventListener('focusin', outside, true); document.addEventListener('keydown', escape)
    return () => { window.removeEventListener('blur', blur); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('focusin', outside, true); document.removeEventListener('keydown', escape) }
  }, [open])
  // Windows open and close projects while the list is on screen.
  useEffect(() => {
    if (!open) return
    let alive = true
    const read = async () => { try { const snapshot = await desktopBridge()?.windows.projects(); if (alive && snapshot) setWindows(snapshot) } catch { /* current bindings remain usable */ } }
    void read()
    const timer = window.setInterval(() => void read(), WINDOWS_REFRESH_MS)
    return () => { alive = false; window.clearInterval(timer) }
  }, [open])
  function toggle() {
    if (open) return close()
    announceHeaderPopover('project-list')
    const rect = trigger.current!.getBoundingClientRect()
    setAnchor({ left: rect.left, top: rect.bottom + 8, width: rect.width }); setOpen(true)
  }
  async function focus(item: ProjectWindow) {
    close()
    if (item.windowId === windows.currentWindowId || projects.includes(item.projectPath)) { onActivate(item.projectPath); return }
    try { await desktopBridge()?.windows.focusProject(item.projectPath) } catch { /* owner may have closed */ }
  }
  return <>
    <ProjectTrigger path={activeProject} typing={Boolean(activeProject && activeProject === composerTypingProject)} open={open} busy={busy} triggerRef={trigger} onClick={toggle}/>
    {open && <WorkspaceSwitcher activity={activity} projects={projects} recent={recent} activeProject={activeProject} otherWindows={windows.items.filter(item => item.windowId !== windows.currentWindowId)} busy={busy} anchor={anchor} panelRef={panel}
      onActivate={onActivate} onUnbind={onUnbind} onFocus={item => void focus(item)} onOpen={onOpen} onLink={onLink} onForget={onForget} onClose={close}
      footer={<div className="grid grid-cols-2 gap-1.5 [&_button]:!min-h-7 [&_button]:!py-1"><Button tone="primary" icon="folder" disabled={busy} onClick={() => { close(); onBrowse?.() }}>Open folder</Button><Button icon="link" disabled={busy} onClick={() => { close(); onBrowseLink?.() }}>Link folder</Button><Button className="col-span-2" icon="plus" onClick={() => { close(); onNewWindow() }}>New / clone project</Button></div>}/>}
  </>
}
