import { useRef, type RefObject } from 'react'

export function WidthSplitter({ container, value, onChange }: {
  container: RefObject<HTMLDivElement | null>; value: number; onChange: (value: number) => void
}) {
  const drag = useRef<number | undefined>(undefined)
  const bound = (next: number) => Math.max(20, Math.min(80, Math.round(next)))
  return <div role="separator" aria-label="Redimensionar composer e terminal" aria-orientation="vertical" tabIndex={0}
    aria-valuemin={20} aria-valuemax={80} aria-valuenow={value} aria-valuetext={`Composer ${value}%, terminal ${100 - value}%`}
    className="relative z-20 w-3 shrink-0 cursor-col-resize touch-none select-none bg-transparent focus-visible:outline-2 focus-visible:outline-whx-accent after:absolute after:left-1 after:top-1/2 after:h-10 after:w-1 after:-translate-y-1/2 after:rounded-full after:bg-whx-faint/60"
    onPointerDown={(event) => {
      if (event.button !== 0) return
      drag.current = event.pointerId
      event.currentTarget.setPointerCapture?.(event.pointerId); event.preventDefault()
    }} onPointerMove={(event) => {
      if (drag.current === undefined || drag.current !== event.pointerId) return
      const rect = container.current?.getBoundingClientRect()
      if (rect?.width) onChange(bound((event.clientX - rect.left) / rect.width * 100))
      event.preventDefault()
    }} onPointerUp={(event) => {
      if (drag.current === undefined || drag.current !== event.pointerId) return
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
      drag.current = undefined
    }} onPointerCancel={() => { drag.current = undefined }} onKeyDown={(event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      onChange(event.key === 'Home' ? 20 : event.key === 'End' ? 80 : bound(value + (event.key === 'ArrowRight' ? 5 : -5)))
    }}/>
}
