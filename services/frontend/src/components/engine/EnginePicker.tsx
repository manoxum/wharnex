import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { translate as uiText } from '../../lib/workspace/localization'
import { Icon } from '../presentation/chrome/Icon'
import { choiceChrome } from '../chat/composer/choices/ComposerSelectChoice'
import { CLI_ENGINES, type PlannerEngine } from '../../lib/engine'
import { EngineIcon } from './EngineIcon'
import { positionPopover, samePopoverPosition, type PopoverPositionState } from '../presentation/workbench/popoverPosition'

const ENGINES: Array<{ id: PlannerEngine; label: string; hint: string }> = [
  { id: 'whx', label: 'whx', hint: 'Planner Wharnex sobre o ChatGPT' },
  { id: 'manual', label: 'Manual', hint: 'Prompts colados à mão; bundles capturados' },
  { id: 'codex', label: CLI_ENGINES.codex.label, hint: 'CLI do Codex num terminal no chat' },
  { id: 'claude', label: CLI_ENGINES.claude.label, hint: 'CLI do Claude Code num terminal no chat' },
]
// The project's global button rules add borders, fills and shadows, so every reset here is important.
const optionReset = '!m-0 !h-auto !min-h-0 !w-full !cursor-pointer !rounded-lg !border-0 !bg-transparent ![box-shadow:none] !font-sans !text-left'
const optionClass = `${optionReset} flex items-center gap-3 !px-2.5 !py-2 text-whx-label !text-whx-soft transition-colors hover:!bg-whx-muted focus-visible:!bg-whx-muted focus-visible:!outline-none focus-visible:![box-shadow:inset_0_0_0_1px_var(--theme-accent,#4f8cff)]`

export type EnginePickerProps = {
  value: PlannerEngine; disabled?: boolean
  /** The chat has history, so a switch first asks whether to carry it to the new engine. */
  hasContext?: boolean
  onChange?: (engine: PlannerEngine, options?: { transfer?: boolean }) => void
}

/** The menu is portalled: the composer toolbar scrolls horizontally and would clip an absolutely positioned list. */
export function EnginePicker({ value, disabled, hasContext = false, onChange }: EnginePickerProps) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState<PlannerEngine | undefined>()
  const [anchor, setAnchor] = useState<PopoverPositionState>({ left: 0, top: 0, maxHeight: 400, side: 'top', fontScale: '1' })
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const listId = useId()
  const current = ENGINES.find((item) => item.id === value) ?? ENGINES[0]
  const close = () => { setOpen(false); setPending(undefined) }

  useLayoutEffect(() => {
    if (!open || !trigger.current || !panel.current) return
    const next = { ...positionPopover(trigger.current.getBoundingClientRect(), {
      width: panel.current.getBoundingClientRect().width, height: panel.current.scrollHeight,
    }, { width: window.innerWidth, height: window.innerHeight }), fontScale: getComputedStyle(trigger.current).getPropertyValue('--ui-font-scale') || '1' }
    setAnchor((current) => samePopoverPosition(current, next) ? current : next)
  }, [open, pending])
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"], [data-primary-choice]')?.focus()
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) close()
    }
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('resize', close)
    return () => { document.removeEventListener('pointerdown', outside, true); window.removeEventListener('resize', close) }
  }, [open])

  const finish = (engine: PlannerEngine, options?: { transfer?: boolean }) => { close(); trigger.current?.focus(); onChange?.(engine, options) }
  const choose = (engine: PlannerEngine) => {
    if (engine === value) return close()
    if (hasContext) setPending(engine); else finish(engine)
  }
  const move = (event: KeyboardEvent, step: number) => {
    event.preventDefault()
    const items = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(index + step + items.length) % items.length]?.focus()
  }
  const keyboard = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); trigger.current?.focus() }
    else if (event.key === 'ArrowDown') move(event, 1)
    else if (event.key === 'ArrowUp') move(event, -1)
  }
  const target = ENGINES.find((item) => item.id === pending)

  return <>
    <button ref={trigger} type="button" className={`${choiceChrome} cursor-pointer`} disabled={disabled || !onChange} aria-label={uiText('Engine do chat')}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} title={uiText(current.hint)}
      onClick={() => open ? close() : setOpen(true)}>
      <EngineIcon engine={current.id} size={13}/>
      <span className="text-whx-label font-medium">{current.label}</span>
      <Icon name="chevron" size={11}/>
    </button>
    {open && createPortal(<div ref={panel} id={listId} onKeyDown={keyboard} style={{ position: 'fixed', left: anchor.left, top: anchor.top, maxHeight: anchor.maxHeight, '--ui-font-scale': anchor.fontScale } as React.CSSProperties}
      role={target ? 'dialog' : 'listbox'} aria-label={uiText(target ? 'Transferir contexto' : 'Engine do chat')}
      className="z-[11000] box-border grid w-[min(320px,calc(100vw-16px))] gap-0.5 overflow-y-auto rounded-xl border border-solid border-whx-border-soft bg-whx-popover p-1.5 shadow-[0_16px_48px_var(--theme-shadow)]">
      {!target && <div className="mb-1 flex items-center gap-2.5 border-b border-whx-border-soft px-2.5 py-2.5"><span className="text-whx-accent"><Icon name="sparkles" size={16}/></span><span><strong className="block text-whx-label font-semibold text-whx-text">{uiText('Engine do chat')}</strong><small className="block text-whx-caption text-whx-faint">{uiText('Escolha quem acompanha esta conversa.')}</small></span></div>}
      {target ? <div className="grid gap-0.5 text-whx-label text-whx-soft">
        <p className="m-0 px-2.5 pb-1.5 pt-1 text-whx-caption text-whx-faint">{uiText('Levar o contexto desta conversa para')} <strong>{target.label}</strong>?</p>
        <button type="button" data-primary-choice className={`${optionClass} !bg-whx-accent/15`} onClick={() => finish(target.id, { transfer: true })}><Icon name="clipboard" size={16}/><strong className="font-medium text-whx-text">{uiText('Transferir contexto')}</strong></button>
        <button type="button" className={optionClass} onClick={() => finish(target.id)}><Icon name="arrow-right" size={16}/>{uiText('Só mudar')}</button>
        <button type="button" className={optionClass} onClick={() => setPending(undefined)}><Icon name="arrow-left" size={16}/>{uiText('Voltar')}</button>
      </div> : ENGINES.map((item) => <button key={item.id} type="button" role="option" aria-selected={item.id === value} data-engine-option={item.id}
        className={`${optionClass} ${item.id === value ? '!bg-whx-accent/15' : ''}`} onClick={() => choose(item.id)}>
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${item.id === value ? 'bg-whx-accent/15 text-whx-accent' : 'bg-whx-muted text-whx-soft'}`}><EngineIcon engine={item.id} size={20}/></span>
        <span className="min-w-0 flex-1"><strong className="block text-whx-label font-medium leading-tight text-whx-text">{item.label}</strong><small className="mt-0.5 block truncate text-whx-caption font-normal leading-tight text-whx-faint">{uiText(item.hint)}</small></span>
        {item.id === value && <span className="shrink-0 text-whx-accent"><Icon name="check" size={14}/></span>}
      </button>)}
    </div>, document.body)}
  </>
}
