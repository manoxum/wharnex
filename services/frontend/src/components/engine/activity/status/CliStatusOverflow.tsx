import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { ControlPopover } from '../../../presentation/workbench'
import { useEditorAssistant } from '../../../presentation/workbench/assistant'
import { fitStatus } from './fitStatus'

export type StatusItem = { id: string; label: string; content: ReactNode }

const moreButtonWidth = 32 // Shared IconButton without an adornment.
const itemChrome = 'inline-flex w-max shrink-0 items-center whitespace-nowrap'

export function CliStatusOverflow({ items }: { items: StatusItem[] }) {
  const compact = useEditorAssistant()
  const row = useRef<HTMLDivElement>(null)
  const elements = useRef(new Map<string, HTMLDivElement>())
  const [visibleCount, setVisibleCount] = useState(items.length)
  const [open, setOpen] = useState(false)
  const shownCount = compact ? items.length : visibleCount
  const overflow = items.slice(shownCount)
  const more = uiText('Mais controlos da CLI')

  useLayoutEffect(() => {
    const container = row.current
    if (compact || !container || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      if (!container.clientWidth) return
      const gap = parseFloat(getComputedStyle(container).columnGap) || 0
      const widths = items.map(({ id }) => elements.current.get(id)?.getBoundingClientRect().width || 0)
      const fitted = fitStatus(widths, container.clientWidth, gap, moreButtonWidth)
      setVisibleCount(fitted)
      if (fitted === items.length) setOpen(false)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    for (const element of elements.current.values()) observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [items, visibleCount, open, compact])

  const renderItem = ({ id, content }: StatusItem) => <div key={id} data-cli-status={id} className={`${itemChrome} [&_button[aria-pressed=true]]:!bg-whx-accent/15 [&_button[aria-pressed=true]]:!text-whx-accent`}
    ref={(node) => { if (node) elements.current.set(id, node); else elements.current.delete(id) }}>{content}</div>

  return <div ref={row} data-cli-status-row className={`relative flex w-full min-w-0 items-center gap-1 ${compact ? 'flex-wrap' : 'h-8'} [&>button[aria-expanded=true]]:!bg-whx-accent/15 [&>button[aria-expanded=true]]:!text-whx-accent`}>
    {items.slice(0, shownCount).map(renderItem)}
    {overflow.length > 0 && <ControlPopover label={more} icon="more-horizontal" density="compact" alignment="end"
      open={open} onOpenChange={setOpen} triggerTitle={more}>
      <div className="grid min-w-0 gap-0.5">
        {overflow.map((item) => <div key={item.id} className="flex min-h-8 min-w-0 items-center justify-between gap-2 rounded-md px-2 hover:bg-whx-hover/60">
          <span className="min-w-0 text-whx-label text-whx-soft">{uiText(item.label)}</span>{renderItem(item)}
        </div>)}
      </div>
    </ControlPopover>}
    {/* Closed items stay measurable without taking space or receiving focus. */}
    {!open && overflow.length > 0 && <div inert aria-hidden="true" className="pointer-events-none invisible absolute inset-0 overflow-hidden">
      <div className="flex w-max">{overflow.map(renderItem)}</div>
    </div>}
  </div>
}
