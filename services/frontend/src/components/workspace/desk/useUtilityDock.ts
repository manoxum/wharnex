import { useLayoutEffect, useRef, useState } from 'react'

/** Measure the one mounted operational surface so every destination reserves its actual height. */
export function useUtilityDock() {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const measure = () => setHeight(Math.round(root.getBoundingClientRect().height))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [])
  return { ref, height }
}
