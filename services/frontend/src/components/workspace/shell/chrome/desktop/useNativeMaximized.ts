import { useEffect, useRef, useState } from 'react'
import { desktopBridge } from '../../../../../lib/desktop/bridge/desktop'

export function useNativeMaximized(enabled: boolean) {
  const [maximized, setMaximized] = useState<boolean>()
  const observedEvent = useRef(false)
  const toggling = useRef(false)

  useEffect(() => {
    const windows = enabled ? desktopBridge()?.windows : undefined
    if (!windows) return
    let active = true
    observedEvent.current = false
    const unsubscribe = windows.onMaximized?.(next => {
      observedEvent.current = true
      setMaximized(next)
    })
    void windows.info?.().then(info => {
      if (active && !observedEvent.current) setMaximized(info.maximized)
    }).catch(() => {})
    return () => { active = false; unsubscribe?.() }
  }, [enabled])

  async function toggle() {
    const windows = desktopBridge()?.windows
    if (!windows || toggling.current) return
    toggling.current = true
    try {
      const result = await windows.toggleMaximize()
      // The native event is authoritative when a window manager applies the
      // transition asynchronously. Older preloads only have the invoke result.
      if (!windows.onMaximized && result?.ok) {
        observedEvent.current = true
        setMaximized(result.maximized)
      }
    } finally {
      toggling.current = false
    }
  }

  return { maximized, toggle }
}
