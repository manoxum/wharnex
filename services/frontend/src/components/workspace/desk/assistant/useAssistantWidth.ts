import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

const preference = 'wharnex.assistant.width.v1'
function rememberedWidth() {
  try { const value = Number(localStorage.getItem(preference)); return value >= 260 ? value : undefined } catch { return undefined }
}

export function useAssistantWidth(active: boolean, tool: boolean) {
  const panel = useRef<HTMLDivElement>(null)
  const requested = useRef(rememberedWidth())
  const [width, setWidth] = useState(requested.current)
  const [bounds, setBounds] = useState({ min: 260, max: 900 })
  const drag = useRef<{ id: number; x: number; width: number } | undefined>(undefined)
  useLayoutEffect(() => {
    const element = panel.current
    const canvas = element?.closest(tool ? '[data-workbench-desk]' : '.workspace-surface-primary')
    if (!active || !element || !canvas) return
    const measure = () => {
      const total = canvas.getBoundingClientRect().width
      if (!total) return
      const styles = getComputedStyle(canvas)
      const rails = tool ? (parseFloat(styles.getPropertyValue('--desk-navigation-width')) || 48) + (parseFloat(styles.getPropertyValue('--desk-right-rail-width')) || 0) + 8 : 0
      const max = Math.max(0, Math.min(900, total - rails - (total >= (tool ? 901 : 660) ? 280 : 0)))
      const next = { min: Math.min(260, max), max }
      if (requested.current === undefined) requested.current = element.getBoundingClientRect().width + (tool ? 8 : 0)
      setBounds(next)
      setWidth(Math.max(next.min, Math.min(next.max, requested.current ?? (element.getBoundingClientRect().width + (tool ? 8 : 0)))))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)
    if (tool) canvas.querySelectorAll('.workspace-side-rail').forEach(rail => observer.observe(rail))
    return () => observer.disconnect()
  }, [active, tool])
  const update = (value: number) => {
    const next = Math.round(Math.max(bounds.min, Math.min(bounds.max, value)))
    requested.current = next; setWidth(next)
    try { localStorage.setItem(preference, String(next)) } catch { /* Window-local geometry still works. */ }
  }
  const begin = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !panel.current) return
    drag.current = { id: event.pointerId, x: event.clientX, width: panel.current.getBoundingClientRect().width + (tool ? 8 : 0) }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    event.currentTarget.focus(); event.preventDefault()
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current
    if (start?.id === event.pointerId) { update(start.width + start.x - event.clientX); event.preventDefault() }
  }
  const keyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    update(event.key === 'Home' ? bounds.min : event.key === 'End' ? bounds.max : (width || 380) + (event.key === 'ArrowLeft' ? 24 : -24))
  }
  return { panel, width, bounds, begin, move, keyboard, finish: () => { drag.current = undefined } }
}
