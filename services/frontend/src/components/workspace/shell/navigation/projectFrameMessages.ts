import { useLayoutEffect, type RefObject } from 'react'
import { subscribeHeaderPopover } from '../../../../lib/desktop/bridge/headerPopover'

export function sendToProject(frame: HTMLIFrameElement | undefined, message: Record<string, string>) {
  try { frame?.contentWindow?.postMessage(message, window.location.origin) } catch { /* same-origin best effort */ }
}

export function useProjectHeaderOverlays(frames: RefObject<Map<string, HTMLIFrameElement>>, activeProject: RefObject<string>) {
  useLayoutEffect(() => subscribeHeaderPopover((source) => {
    if (source !== 'attention') sendToProject(frames.current.get(activeProject.current), { type: 'wharness:close-header-overlays' })
  }), [frames, activeProject])
}
