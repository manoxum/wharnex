import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../../presentation/chrome/Icon'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { navigateTools } from './toolNavigation'

const toolRows = '[&_[data-workspace-tool]]:!h-11 [&_[data-workspace-tool]]:!w-full [&_[data-workspace-tool]]:!grid-cols-[20px_minmax(0,1fr)_auto] [&_[data-workspace-tool]]:!justify-items-start [&_[data-workspace-tool]]:!gap-2 [&_[data-workspace-tool]]:!px-2 [&_[data-workspace-tool]>span]:!block'
const toolBadges = '[&_[data-workspace-tool]>b]:!static [&_[data-workspace-tool]>b]:!col-start-3 [&_[data-workspace-tool]>b]:!row-start-1 [&_[data-workspace-tool]>b]:!min-w-5 [&_[data-workspace-tool]>b]:!justify-self-end [&_[data-workspace-tool]>b]:!self-center [&_[data-workspace-tool]>b]:!px-1 [&_[data-workspace-tool]>b]:!leading-5'

/** A bounded flyout keeps the primary destinations in view even with every tool installed. */
export function AdvancedToolMenu({ children, active, compact = false, onDrop, onDragOver }: { onDrop?: (event: DragEvent) => void; onDragOver?: (event: DragEvent) => void; children: ReactNode; active: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ left: 0, top: 0, height: 320 })
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()
  const close = (restore = false) => { setOpen(false); if (restore) trigger.current?.focus() }
  const show = () => {
    const rect = trigger.current?.getBoundingClientRect()
    if (rect) setPosition({ left: Math.max(8, Math.min(rect.right + 12, window.innerWidth - 272)), top: Math.max(72, Math.min(rect.top, window.innerHeight - 420)), height: Math.max(180, window.innerHeight - 112) })
    setOpen(true)
  }
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) close() }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); close(true) } }
    const resize = () => close(true)
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape); window.addEventListener('resize', resize)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); window.removeEventListener('resize', resize) }
  }, [open])
  return <div className="mt-4 w-full border-t border-whx-border-soft pt-3">
    <button ref={trigger} type="button" aria-label={uiText('Mais ferramentas')} aria-controls={open ? id : undefined} aria-expanded={open} onClick={() => open ? close() : show()} onDragEnter={event => { onDragOver?.(event); if (onDrop && !open) show() }} onDragOver={onDragOver} onDrop={onDrop} className={`relative !flex !min-h-11 !w-full !items-center !justify-center !gap-3 !rounded-md !border-0 !px-3 !shadow-none focus-visible:!outline-whx-focus ${compact ? '' : 'min-[900px]:!justify-start'} ${active || open ? '!bg-[var(--theme-navigation-hover)] !text-[var(--theme-navigation-text)]' : '!bg-transparent !text-[var(--theme-navigation-text)] hover:!bg-[var(--theme-navigation-hover)]'}`}>
      <span className="relative grid size-[21px] shrink-0 place-items-center motion-safe:transition-transform motion-safe:[button:active_&]:scale-85"><Icon name="tools" size={21}/></span><span className={`hidden text-whx-body ${compact ? '' : 'min-[900px]:inline'}`}>{uiText('Mais ferramentas')}</span>{active && <i aria-hidden="true" className={`absolute right-1 top-1 size-1 rounded-full bg-whx-accent ${compact ? '' : 'min-[900px]:right-3 min-[900px]:top-1/2 min-[900px]:-translate-y-1/2'}`}/>}
    </button>
    {open && createPortal(<div ref={panel} id={id} role="dialog" aria-label={uiText('Mais ferramentas')} className={`${toolRows} ${toolBadges} fixed z-[200] flex w-60 flex-col gap-1 overflow-auto rounded-xl border border-whx-border bg-[var(--theme-navigation)] p-3 text-[var(--theme-navigation-text)] shadow-xl`} style={{ left: position.left, top: position.top, maxHeight: Math.min(position.height, window.innerHeight - position.top - 24) }} onDragEnter={onDragOver} onDragOver={onDragOver} onDrop={onDrop} onDragEnd={() => close()} onKeyDown={navigateTools} onClick={(event) => { if ((event.target as Element).closest('button[data-workspace-tool]')) close(true) }}>
      <span className="px-3 pb-2 text-whx-caption font-semibold uppercase tracking-wide text-[var(--theme-navigation-muted)]">{uiText('Ferramentas do projeto')}</span>{children}<span className="px-3 pt-2 text-whx-caption leading-relaxed text-[var(--theme-navigation-muted)]">Drag tools here to hide them, or drag them into the main menu.</span>
    </div>, document.body)}
  </div>
}
