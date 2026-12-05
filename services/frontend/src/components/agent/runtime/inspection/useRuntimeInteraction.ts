import { useEffect, type RefObject } from 'react'
import type { desktopBridge } from '../../../../lib/desktop/bridge/desktop'
import { interactionBounds } from './runtimeModel'

type Props = {
  bridge: NonNullable<ReturnType<typeof desktopBridge>>['agents'] | undefined
  interactionId?: string; selected?: DesktopAgentRuntimeAgent
  interactionHostRef: RefObject<HTMLDivElement | null>
  onErrorRef: RefObject<((message: string) => void) | undefined>
  setInteractionId: (id: string | undefined) => void
}
export function useRuntimeInteraction({ bridge, interactionId, selected, interactionHostRef, onErrorRef, setInteractionId }: Props) {
  useEffect(() => {
    if (!bridge || !interactionId || selected?.id !== interactionId || selected.role !== 'worker') return
    const host = interactionHostRef.current
    if (!host) return
    let active = true
    let frame = 0
    const sync = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (active && interactionHostRef.current) void bridge.setInteractionBounds(interactionId, interactionBounds(interactionHostRef.current)).catch(() => {})
      })
    }
    void bridge.openInteraction(interactionId, interactionBounds(host)).catch((error) => {
      if (!active) return
      setInteractionId(undefined)
      onErrorRef.current?.(error instanceof Error ? error.message : 'Não foi possível abrir a interação com o Worker')
    })
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(sync)
    observer?.observe(host)
    window.addEventListener('resize', sync)
    window.addEventListener('scroll', sync, true)
    return () => {
      active = false
      observer?.disconnect()
      window.removeEventListener('resize', sync)
      window.removeEventListener('scroll', sync, true)
      void bridge.closeInteraction(interactionId).catch(() => {})
    }
  }, [bridge, interactionId, selected?.id, selected?.role])

}
