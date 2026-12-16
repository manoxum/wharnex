import { translate as uiText } from '../../../../../lib/workspace/localization'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../../../presentation/chrome/Icon'
import { ProjectRow, ProjectActions } from './switcher'
import type { ProjectRowActivity } from './switcher/ProjectRow'
import { copyEditorText } from '../../../../../lib/editor/files'
type ProjectWindow = { windowId: string; projectPath: string; focused: boolean }
const FAVORITES = 'wharnex.workspace.favorites.v1'
function loadFavorites(): string[] { try { const value = JSON.parse(localStorage.getItem(FAVORITES) || '[]'); return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [] } catch { return [] } }
export function WorkspaceSwitcher({ activity = {}, projects, recent, activeProject, otherWindows, busy, anchor, panelRef, onActivate, onUnbind, onFocus, onOpen, onLink, onForget, onBrowse, onClose, footer }: {
  footer?: ReactNode
  activity?: Record<string, ProjectRowActivity>
  projects: string[]; recent: string[]; activeProject: string; otherWindows: ProjectWindow[]; busy: boolean
  anchor: { left: number; top: number; width: number }; panelRef: RefObject<HTMLDivElement | null>
  onActivate: (path: string) => void; onUnbind: (path: string) => void; onFocus: (item: ProjectWindow) => void
  onLink?: (path: string) => void; onOpen?: (path: string) => void; onForget?: (path: string) => void; onBrowse?: () => void; onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [managed, setManaged] = useState<string>()
  const [notice, setNotice] = useState('')
  const [favorites, setFavorites] = useState(loadFavorites)
  const [position, setPosition] = useState({ left: anchor.left, top: anchor.top })
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current?.focus() }, [])
  useLayoutEffect(() => {
    const place = () => { const rect = panelRef.current?.getBoundingClientRect(); if (rect) setPosition({ left: Math.max(8, Math.min(anchor.left, window.innerWidth - rect.width - 8)), top: Math.max(8, Math.min(anchor.top, window.innerHeight - rect.height - 8)) }) }
    place(); window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchor, panelRef, query, managed])
  useEffect(()=>{if(managed)panelRef.current?.querySelector<HTMLButtonElement>('[data-project-back]')?.focus()},[managed,panelRef])
  function favorite(path: string) { const next = favorites.includes(path) ? favorites.filter((item) => item !== path) : [...favorites, path]; setFavorites(next); try { localStorage.setItem(FAVORITES, JSON.stringify(next)) } catch { /* best effort */ } }
  const matches = (path: string) => path.toLowerCase().includes(query.toLowerCase())
  const windows = new Map(otherWindows.map((item) => [item.projectPath, item]))
  const known = [...new Set([...projects, ...windows.keys(), ...recent, ...favorites])]
  const groups = [
    { id: 'favorites', label: uiText("Favoritos"), paths: known.filter((path) => favorites.includes(path)) },
    { id: 'current', label: uiText("Nesta janela"), paths: projects.filter((path) => !favorites.includes(path)) },
    { id: 'other', label: uiText("Outras janelas"), paths: [...windows.keys()].filter((path) => !favorites.includes(path) && !projects.includes(path)) },
    { id: 'recent', label: uiText("Recentes"), paths: recent.filter((path) => !projects.includes(path) && !windows.has(path) && !favorites.includes(path)) },
  ]
  const choose = (path: string) => { onClose(); if (projects.includes(path)) onActivate(path); else if (windows.has(path)) onFocus(windows.get(path)!); else onOpen?.(path) }
  async function copyPath(path:string){try{await copyEditorText(path);setNotice('Full path copied')}catch(error){setNotice(error instanceof Error?error.message:'Could not copy path')}}
  function back(){setManaged(undefined);requestAnimationFrame(()=>input.current?.focus())}
  return createPortal(<div ref={panelRef} role="dialog" aria-label={uiText("Projetos abertos")} className={`project-window-popover fixed z-[10000] flex max-h-[min(480px,calc(100dvh-24px))] ${managed ? 'w-[min(320px,calc(100vw-24px))]' : 'w-[min(380px,calc(100vw-24px))]'} flex-col overflow-hidden rounded-xl border border-whx-border bg-whx-popover text-whx-text shadow-[0_16px_48px_var(--theme-shadow)] [-webkit-app-region:no-drag]`} style={position} onKeyDown={event=>{
    const buttons=[...(panelRef.current?.querySelectorAll<HTMLButtonElement>('button[data-project-select]:not(:disabled)')||[])];const index=buttons.indexOf(document.activeElement as HTMLButtonElement)
    if(['ArrowUp','ArrowDown','Home','End'].includes(event.key)&&!managed){event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length]?.focus()}
    if(event.key==='Enter'&&event.target===input.current){event.preventDefault();buttons[0]?.click()}
    if(event.key==='Escape'){event.preventDefault();onClose()}
  }}>
    {!managed && <header className="flex min-h-9 shrink-0 items-center justify-between border-b border-whx-border-soft px-4"><strong className="text-whx-label font-semibold">Projects</strong><span className="text-whx-caption text-whx-faint">{known.length} workspaces</span></header>}
    {managed?<div className="min-h-0 overflow-y-auto"><ProjectActions onLink={onLink ? () => { onClose(); onLink(managed!) } : undefined} path={managed} pinned={favorites.includes(managed)} busy={busy} bound={projects.includes(managed)} canForget={recent.includes(managed)&&!!onForget} onPin={()=>favorite(managed)} onCopy={()=>void copyPath(managed)} onUnbind={()=>{onClose();onUnbind(managed);setManaged(undefined)}} onForget={()=>{onForget?.(managed);setManaged(undefined)}} onBack={back}/></div>:<>
      <div className="shrink-0 px-2 pb-1 pt-2"><label className="flex h-7 min-w-0 items-center gap-2.5 rounded-lg border border-whx-border-soft bg-whx-side/50 px-3 focus-within:border-whx-primary/40 focus-within:ring-1 focus-within:ring-whx-primary/10"><span className="text-whx-faint"><Icon name="search" size={14}/></span><input ref={input} aria-label={uiText('Pesquisar projetos')} placeholder="Find a project…" value={query} onChange={event=>setQuery(event.target.value)} className="!h-full !w-0 !min-w-0 !flex-1 !rounded-none !border-0 !bg-transparent !p-0 !text-whx-label !text-whx-text !shadow-none !outline-none !ring-0 placeholder:!text-whx-faint"/>{query?<button type="button" aria-label="Clear project search" onClick={()=>{setQuery('');input.current?.focus()}} className="grid size-5 shrink-0 place-items-center rounded border-0 bg-transparent p-0 text-whx-faint hover:text-whx-text"><Icon name="close" size={12}/></button>:<kbd className="rounded border border-whx-border-soft px-1 font-sans text-[10px] text-whx-faint">Esc</kbd>}</label></div>
      <div className="min-h-0 overflow-y-auto px-2 pb-2">
        {groups.map(group=>{const paths=group.paths.filter(matches);return paths.length?<section key={group.id} className="pt-2 [&+section]:mt-1"><h3 className="!m-0 px-1 pb-1 !text-[10px] !font-medium uppercase tracking-[0.08em] !text-whx-faint">{group.label}</h3><div className="grid gap-0.5">{paths.map(path=><ProjectRow key={path} path={path} current={path===activeProject} pinned={favorites.includes(path)} external={windows.has(path)&&!projects.includes(path)} disabled={busy||!projects.includes(path)&&!windows.has(path)&&!onOpen} manageDisabled={busy} onChoose={()=>choose(path)} onManage={()=>{setNotice('');setManaged(path)}} activity={{ ...activity[path], open: projects.includes(path)||windows.has(path) }}/>)}</div></section>:null})}
        {!known.some(matches)&&<p className="px-2 py-6 text-center text-whx-caption text-whx-faint">{uiText('Nenhum projeto encontrado.')}</p>}
      </div>
    </>}
    {notice&&<p role="status" className="m-0 border-t border-whx-border-soft px-4 py-2 text-whx-caption text-whx-faint">{notice}</p>}
    {!managed&&<footer className="shrink-0 border-t border-whx-border-soft bg-whx-side/50 p-2">{footer||<button type="button" disabled={busy||!onBrowse} className="flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-whx-border bg-whx-surface px-3 text-whx-label text-whx-soft hover:bg-whx-hover" onClick={()=>{onClose();onBrowse?.()}}><Icon name="folder" size={15}/>{uiText('Abrir outro projeto…')}</button>}</footer>}
  </div>, document.body)
}
