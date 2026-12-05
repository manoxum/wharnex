import { useContext, useEffect, useId, useRef, useState, type CSSProperties, type Dispatch, type FormEventHandler, type FocusEventHandler, type ReactNode, type SetStateAction } from 'react'
import { COMPOSER_MAX_HEIGHT, COMPOSER_MIN_HEIGHT } from '../../../../lib/chat/history/workspaceMemory'
import { COMPOSER_SURFACE_LAYOUT_CLASS } from '../composerLayout'
import { ComposerDisclosure } from './composerDisclosure'
import { ComposerPanelControl } from './panelControl'

type Props = {
  children: ReactNode; height: number; onHeight: Dispatch<SetStateAction<number>>
  className?: string; style?: CSSProperties; onFocusCapture?: FocusEventHandler<HTMLFormElement>; contentKey: string; onSubmit: FormEventHandler<HTMLFormElement>
}
const clampComposerHeight = (height: number) => Math.min(COMPOSER_MAX_HEIGHT, Math.max(COMPOSER_MIN_HEIGHT, Math.round(height)))

/** Fold the body without unmounting its editor or changing the saved expanded height. */
export function ComposerFrame({ children, height, onHeight, className = '', style, contentKey, onSubmit, onFocusCapture }: Props) {
  const panel = useContext(ComposerPanelControl)
  const [localCollapsed, setCollapsed] = useState(false)
  const collapsed = panel?.collapsed ?? localCollapsed
  const collapsedRef = useRef(collapsed)
  collapsedRef.current = collapsed
  const form = useRef<HTMLFormElement>(null)
  const resize = useRef<{ pointerId: number; y: number; height: number } | undefined>(undefined)
  const id = useId()

  useEffect(() => {
    if (panel || collapsed || !form.current) return
    const element = form.current
    const body = element.querySelector<HTMLElement>('.composer-scroll-area')
    const footer = element.querySelector<HTMLElement>('.composer-footer')
    if (!body || !footer) return
    const borderBox = Math.max(0, element.offsetHeight - element.clientHeight)
    const identityHeight = element.querySelector<HTMLElement>('.composer-project-identity')?.offsetHeight ?? 0
    const next = clampComposerHeight(Math.ceil(body.scrollHeight + footer.offsetHeight + identityHeight + borderBox))
    onHeight((current) => Math.max(current, next))
  }, [panel, collapsed, contentKey, onHeight])
  useEffect(() => {
    if (panel || collapsed || !form.current || typeof ResizeObserver === 'undefined') return
    const element = form.current
    const observer = new ResizeObserver(() => {
      if (collapsedRef.current) return
      const next = element.getBoundingClientRect().height
      if (next > 0) onHeight(clampComposerHeight(next))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [panel, collapsed, onHeight])
  const toggle = () => {
    if (panel) { panel.toggle(); return }
    setCollapsed((current) => !current)
    if (collapsed) window.requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus())
  }
  return <ComposerDisclosure value={{ collapsed, toggle, id }}>
    <form onFocusCapture={onFocusCapture} ref={form} id={id} data-collapsed={collapsed} onSubmit={onSubmit} style={{ ...style, height: panel ? '100%' : collapsed ? 'auto' : height }}
      className={`${COMPOSER_SURFACE_LAYOUT_CLASS} ${className} ${collapsed ? '!min-h-0 [&>.composer-scroll-area]:!hidden [&>.composer-project-attention]:!hidden [&>.composer-footer]:!border-t-0' : ''}`}>
      {!panel && !collapsed && <div className="composer-resize-handle" role="separator" aria-orientation="horizontal" aria-label="Redimensionar altura do chat composer"
        aria-valuemin={COMPOSER_MIN_HEIGHT} aria-valuemax={COMPOSER_MAX_HEIGHT} aria-valuenow={height} tabIndex={0}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          resize.current = { pointerId: event.pointerId, y: event.clientY, height: form.current?.getBoundingClientRect().height || height }
          event.currentTarget.setPointerCapture?.(event.pointerId); event.preventDefault()
        }} onPointerMove={(event) => {
          const start = resize.current
          if (!start || start.pointerId !== event.pointerId) return
          onHeight(clampComposerHeight(start.height + start.y - event.clientY)); event.preventDefault()
        }} onPointerUp={(event) => {
          if (resize.current?.pointerId !== event.pointerId) return
          if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
          resize.current = undefined
        }} onPointerCancel={() => { resize.current = undefined }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault(); onHeight((current) => clampComposerHeight(current + (event.key === 'ArrowUp' ? 24 : -24)))
        }}/>}
      {children}
    </form>
  </ComposerDisclosure>
}
