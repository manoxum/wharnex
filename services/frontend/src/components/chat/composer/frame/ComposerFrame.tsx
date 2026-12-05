import { useContext, useEffect, useId, useRef, useState, type CSSProperties, type Dispatch, type FormEventHandler, type FocusEventHandler, type ReactNode, type SetStateAction } from 'react'
import { useEditorAssistant } from '../../../presentation/workbench/assistant'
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
  const compact = useEditorAssistant()
  const [assistantHeight, setAssistantHeight] = useState(176)
  const frameHeight = compact ? assistantHeight : height
  const resizeHeight = compact ? setAssistantHeight : onHeight
  const panel = useContext(ComposerPanelControl)
  const [localCollapsed, setCollapsed] = useState(false)
  const collapsed = panel?.collapsed ?? localCollapsed
  const [toolbarMinimum, setToolbarMinimum] = useState(COMPOSER_MIN_HEIGHT)
  const form = useRef<HTMLFormElement>(null)
  const resize = useRef<{ pointerId: number; y: number; height: number } | undefined>(undefined)
  const id = useId()

  useEffect(() => {
    if (compact || panel || collapsed || !form.current) return
    const element = form.current
    const body = element.querySelector<HTMLElement>('.composer-scroll-area')
    const footer = element.querySelector<HTMLElement>('.composer-footer')
    if (!body || !footer) return
    const borderBox = Math.max(0, element.offsetHeight - element.clientHeight)
    const identityHeight = element.querySelector<HTMLElement>('.composer-project-identity')?.offsetHeight ?? 0
    const next = clampComposerHeight(Math.ceil(body.scrollHeight + footer.scrollHeight + identityHeight + borderBox))
    onHeight((current) => Math.max(current, next))
  }, [compact, panel, collapsed, contentKey, onHeight])
  useEffect(() => {
    const element = form.current
    const footer = element?.querySelector<HTMLElement>('.composer-footer')
    if (compact || panel || collapsed || !element || !footer) return
    const measure = () => {
      if (!element.clientWidth) return
      const identity = element.querySelector<HTMLElement>('.composer-project-identity')?.offsetHeight ?? 0
      const border = element.offsetHeight - element.clientHeight
      setToolbarMinimum(clampComposerHeight(footer.scrollHeight + identity + border + 72))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(footer)
    return () => observer.disconnect()
  }, [compact, panel, collapsed])
  const toggle = () => {
    if (panel) { panel.toggle(); return }
    setCollapsed((current) => !current)
    if (collapsed) window.requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus())
  }
  return <ComposerDisclosure value={{ collapsed, toggle, id }}>
    <form onFocusCapture={onFocusCapture} ref={form} id={id} data-collapsed={collapsed} onSubmit={onSubmit} style={{ ...style, height: panel ? '100%' : collapsed ? 'auto' : Math.max(frameHeight, compact ? COMPOSER_MIN_HEIGHT : toolbarMinimum) }}
      className={`${COMPOSER_SURFACE_LAYOUT_CLASS} ${className} ${collapsed ? '!min-h-0 [&>.composer-scroll-area]:!hidden [&>.composer-project-attention]:!hidden [&>.composer-footer]:!border-t-0' : ''}`}>
      {!panel && !collapsed && <div className="composer-resize-handle" role="separator" aria-orientation="horizontal" aria-label="Redimensionar altura do chat composer"
        aria-valuemin={COMPOSER_MIN_HEIGHT} aria-valuemax={COMPOSER_MAX_HEIGHT} aria-valuenow={Math.max(frameHeight, compact ? COMPOSER_MIN_HEIGHT : toolbarMinimum)} tabIndex={0}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          resize.current = { pointerId: event.pointerId, y: event.clientY, height: form.current?.getBoundingClientRect().height || frameHeight }
          event.currentTarget.setPointerCapture?.(event.pointerId); event.preventDefault()
        }} onPointerMove={(event) => {
          const start = resize.current
          if (!start || start.pointerId !== event.pointerId) return
          resizeHeight(clampComposerHeight(start.height + start.y - event.clientY)); event.preventDefault()
        }} onPointerUp={(event) => {
          if (resize.current?.pointerId !== event.pointerId) return
          if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
          resize.current = undefined
        }} onPointerCancel={() => { resize.current = undefined }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault(); resizeHeight((current) => clampComposerHeight(current + (event.key === 'ArrowUp' ? 24 : -24)))
        }}/>}
      {children}
    </form>
  </ComposerDisclosure>
}
