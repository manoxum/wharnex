import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { choiceChrome } from '../../chat/composer/choices/ComposerSelectChoice'
import { Icon } from '../../presentation/chrome/Icon'
import { positionPopover, samePopoverPosition, type PopoverPositionState } from '../../presentation/workbench/popoverPosition'

export type CliChoice<Value extends string> = { value: Value; label: string; description?: string; icon?: ReactNode }
type Props<Value extends string> = {
  label: string; title: string; icon: ReactNode; value: Value; options: ReadonlyArray<CliChoice<Value>>
  disabled?: boolean; onChange?: (value: Value) => void
}
const row = '!m-0 !flex !h-auto !min-h-10 !w-full !cursor-pointer !items-center !gap-3 !rounded-lg !border-0 !bg-transparent !px-2.5 !py-2 !text-left !font-sans !shadow-none hover:!bg-whx-hover focus-visible:!bg-whx-hover focus-visible:!outline-none focus-visible:!ring-1 focus-visible:!ring-inset focus-visible:!ring-whx-accent'

/** Portalled choices retain composer width and provide the same keyboard affordances as a native select. */
export function CliChoiceMenu<Value extends string>({ label, title, icon, value, options, disabled, onChange }: Props<Value>) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<PopoverPositionState>({ top: 0, left: 0, maxHeight: 400, side: 'top', fontScale: '1' })
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()
  const [owner, setOwner] = useState('')
  const selected = options.find((option) => option.value === value)
  const close = (focus = false) => { setOpen(false); if (focus) trigger.current?.focus() }
  const show = () => { setOwner(trigger.current?.closest('[role="dialog"]')?.id || ''); setOpen(true) }

  useLayoutEffect(() => {
    if (!open || !trigger.current || !panel.current) return
    const place = () => {
      if (!trigger.current || !panel.current) return
      const next = { ...positionPopover(trigger.current.getBoundingClientRect(), {
        width: panel.current.getBoundingClientRect().width, height: panel.current.scrollHeight,
      }, { width: window.innerWidth, height: window.innerHeight }),
      fontScale: getComputedStyle(trigger.current).getPropertyValue('--ui-font-scale') || '1' }
      setPosition((current) => samePopoverPosition(current, next) ? current : next)
    }
    place()
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place)
    observer?.observe(panel.current)
    window.addEventListener('resize', place)
    return () => { observer?.disconnect(); window.removeEventListener('resize', place) }
  }, [open])

  useEffect(() => {
    if (!open) return
    const current = panel.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      ?? panel.current?.querySelector<HTMLButtonElement>('[role="option"]')
    current?.focus(); current?.scrollIntoView?.({ block: 'nearest' })
    const outside = (event: Event) => {
      const target = event.target
      if (target instanceof Node && !panel.current?.contains(target) && !trigger.current?.contains(target)) close()
    }
    const blur = () => close()
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
    window.addEventListener('blur', blur)
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('focusin', outside, true); window.removeEventListener('blur', blur) }
  }, [open])

  const keyboard = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return }
    if (event.key === 'Tab') { close(); return }
    const items = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    let next: number | undefined
    if (event.key === 'ArrowDown') next = (index + 1) % items.length
    else if (event.key === 'ArrowUp') next = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    if (next !== undefined) { event.preventDefault(); items[next]?.focus() }
  }
  return <>
    <button ref={trigger} type="button" className={`${choiceChrome} !cursor-pointer disabled:!cursor-default disabled:!opacity-45`}
      aria-label={label} title={title} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined}
      disabled={disabled || !onChange} onClick={() => open ? close() : show()}
      onKeyDown={(event) => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); show() } }}>
      <span className="flex shrink-0 items-center">{icon}</span>
      <span className="max-w-[160px] truncate text-whx-label font-medium">{selected?.label ?? value}</span>
      <Icon name="chevron" size={11}/>
    </button>
    {open && createPortal(<div ref={panel} id={id} data-popover-owner={owner || undefined} role="listbox" aria-label={label} onKeyDown={keyboard}
      style={{ top: position.top, left: position.left, maxHeight: position.maxHeight, '--ui-font-scale': position.fontScale } as React.CSSProperties}
      className="fixed z-[11000] box-border flex w-[min(320px,calc(100vw-16px))] flex-col overflow-hidden rounded-xl border border-whx-border-soft bg-whx-popover p-1.5 text-whx-text shadow-[0_16px_48px_var(--theme-shadow)]">
      <div className="flex shrink-0 items-center gap-2 border-b border-whx-border-soft px-2.5 py-2.5 text-whx-caption font-medium text-whx-faint">
        {icon}<span>{label}</span>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain py-1">{options.map((option) => <button type="button" key={option.value}
        role="option" aria-selected={option.value === value} className={`${row} ${option.value === value ? '!bg-whx-accent/10' : ''}`}
        onClick={() => { close(true); onChange?.(option.value) }}>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${option.value === value ? 'bg-whx-accent/15 text-whx-accent' : 'bg-whx-muted text-whx-soft'}`}>{option.icon ?? icon}</span>
        <span className="min-w-0 flex-1"><span className="block text-whx-label font-medium leading-snug text-whx-text">{option.label}</span>
          {option.description && <span className="mt-0.5 block text-whx-caption font-normal leading-relaxed text-whx-faint">{option.description}</span>}</span>
        {option.value === value && <span className="shrink-0 text-whx-accent"><Icon name="check" size={14}/></span>}
      </button>)}</div>
    </div>, document.body)}
  </>
}
