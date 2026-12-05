import { useLayoutEffect, useRef, useState } from 'react'

/** Keep an editable composer and a usable CLI viewport inside the actual workbench. */
export function useAssistantHeight(active: boolean) {
  const root = useRef<HTMLDivElement>(null)
  const [requested, resize] = useState(176)
  const [available, setAvailable] = useState(600)
  useLayoutEffect(() => {
    const workspace = root.current?.closest('.agent-workspace')
    if (!active || !workspace) return
    const measure = () => setAvailable(workspace.getBoundingClientRect().height)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(workspace)
    return () => observer.disconnect()
  }, [active])
  // Reserve 160px for the CLI plus navigation, separator and composer gutters.
  const max = Math.max(112, Math.floor(available - 160 - 72))
  return { root, height: Math.max(112, Math.min(max, requested)), min: 112, max, resize }
}
