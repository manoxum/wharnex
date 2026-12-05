import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
const KEY = 'wharnex.git.file-list-width'
export function useGitFileWidth() {
  const root = useRef<HTMLDivElement>(null)
  const cleanup = useRef<(() => void) | undefined>(undefined)
  const [width, setWidth] = useState(() => { try { return Math.max(260, Math.min(700, Number(localStorage.getItem(KEY)) || 360)) } catch { return 360 } })
  useEffect(() => () => cleanup.current?.(), [])
  const maximum = () => Math.max(260, Math.min(700, (root.current?.getBoundingClientRect().width || 1060) - 364))
  function update(value: number) { const next = Math.round(Math.max(260, Math.min(maximum(), value))); setWidth(next); try { localStorage.setItem(KEY, String(next)) } catch { /* best effort */ } }
  function begin(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return
    event.preventDefault(); cleanup.current?.(); event.currentTarget.focus()
    const startX = event.clientX, initial = root.current?.firstElementChild?.getBoundingClientRect().width || width
    const previous = { cursor: document.body.style.cursor, userSelect: document.body.style.userSelect }
    document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none'
    const move = (pointer: globalThis.PointerEvent) => update(initial + pointer.clientX - startX)
    const finish = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', finish); window.removeEventListener('pointercancel', finish); Object.assign(document.body.style, previous); cleanup.current = undefined }
    cleanup.current = finish
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', finish); window.addEventListener('pointercancel', finish)
  }
  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault(); update(event.key === 'Home' ? 260 : event.key === 'End' ? maximum() : width + (event.key === 'ArrowRight' ? 16 : -16))
  }
  return { root, width, begin, keyboard }
}
