import { CanvasBoundary } from './CanvasBoundary'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PanelActionsTarget, PanelInlineChrome } from '../../../presentation/workbench/chrome'
import { translate as uiText } from '../../../../lib/workspace/localization'

/** Keep editor chrome; other destinations place their controls in the content's tabs. */
export function ManagedPanelChrome({ label, options, children, preserveTitle = false }: { label: string; options: ReactNode; children: ReactNode; preserveTitle?: boolean }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null)
  const [destination, setDestination] = useState<HTMLElement | null>(null)
  const [host] = useState(() => {
    const node = document.createElement('div')
    node.className = 'contents'
    return node
  })
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = body.current
    if (preserveTitle || !root) return
    const locate = () => setDestination(root.querySelector<HTMLElement>('[data-panel-toolbar-slot]') || root.querySelector<HTMLElement>('[data-panel-inline-fallback]'))
    locate()
    const observer = new MutationObserver(locate)
    observer.observe(root, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [preserveTitle])
  useLayoutEffect(() => {
    if (preserveTitle || !destination) return
    // Keep the portal target stable as a lazy tool supplies/replaces its slot.
    // Moving the existing host preserves open menus, focus and action state.
    destination.append(host)
    return () => host.remove()
  }, [destination, host, preserveTitle])
  const controls = <div data-panel-chrome role="toolbar" aria-label={`Ferramentas do painel ${label}`} className={preserveTitle ? 'relative z-20 flex h-9 min-h-9 shrink-0 items-center gap-2 border-b border-whx-border-soft bg-whx-surface px-3' : 'relative z-20 flex shrink-0 items-center gap-1 px-1 py-0.5'}>
    {preserveTitle && <span className="min-w-0 flex-1 truncate text-whx-caption font-medium text-whx-soft">{uiText(label)}</span>}
    <div ref={setTarget} data-panel-actions className="flex min-w-0 shrink-0 items-center gap-1 [&>div]:min-w-0 [&_button]:!min-h-7 [&_button]:!h-7"/>
    {options}
  </div>
  return <PanelInlineChrome.Provider value={!preserveTitle}><PanelActionsTarget.Provider value={target}>
    {preserveTitle && controls}
    <CanvasBoundary ref={body}>
      {!preserveTitle && <header data-panel-inline-fallback hidden={Boolean(destination?.hasAttribute('data-panel-toolbar-slot'))} className={destination?.hasAttribute('data-panel-toolbar-slot') ? '!hidden' : 'flex shrink-0 justify-end bg-whx-surface'}/>}
      {children}
    </CanvasBoundary>
    {!preserveTitle && createPortal(controls, host)}
  </PanelActionsTarget.Provider></PanelInlineChrome.Provider>
}
