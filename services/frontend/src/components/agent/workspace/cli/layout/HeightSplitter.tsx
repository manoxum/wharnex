import { useRef } from 'react'
export function HeightSplitter({ value, onChange, min = 185, max = Math.max(185, Math.round(window.innerHeight * .75)) }: { value: number; onChange: (height: number) => void; min?: number; max?: number }) {
  const drag = useRef<{ id: number; y: number; height: number } | undefined>(undefined)
  const bound = (height: number) => Math.max(min, Math.min(max, Math.round(height)))
  return <div role="separator" aria-label="Redimensionar altura dos painéis" aria-orientation="horizontal" tabIndex={0}
    aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} title="Drag to resize the terminal and message area · ↑ ↓"
    className="relative h-3 shrink-0 cursor-row-resize touch-none select-none focus-visible:outline-2 focus-visible:outline-whx-accent after:absolute after:left-1/2 after:top-1 after:h-1 after:w-10 after:-translate-x-1/2 after:rounded-full after:bg-whx-faint/60"
    onPointerDown={(event) => {
      if (event.button !== 0) return
      drag.current = { id: event.pointerId, y: event.clientY, height: value }
      event.currentTarget.setPointerCapture?.(event.pointerId); event.preventDefault()
    }} onPointerMove={(event) => {
      const start = drag.current
      if (!start || start.id !== event.pointerId) return
      onChange(bound(start.height + start.y - event.clientY)); event.preventDefault()
    }} onPointerUp={(event) => {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
      drag.current = undefined
    }} onPointerCancel={() => { drag.current = undefined }} onKeyDown={(event) => {
      if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      onChange(bound(event.key === 'Home' ? min : event.key === 'End' ? max : value + (event.key === 'ArrowUp' ? 24 : -24)))
    }}/>
}
