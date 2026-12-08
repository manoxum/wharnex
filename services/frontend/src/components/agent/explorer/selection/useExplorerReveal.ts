import { useEffect, useRef, type RefObject } from 'react'

export function useExplorerReveal({
  scope, path, nonce, available, select, expose, treeRef,
}: {
  scope: string
  path?: string
  nonce: number
  available: boolean
  select: (path: string) => void
  expose: (path: string) => void
  treeRef: RefObject<HTMLDivElement | null>
}) {
  const handled = useRef<{ scope: string; nonce: number; path: string }>(undefined)
  useEffect(() => {
    if (!path || !available) return
    if (handled.current?.scope === scope && handled.current.nonce === nonce && handled.current.path === path) return

    expose(path)
    select(path)
    let focusFrame = 0
    const renderFrame = window.requestAnimationFrame(() => {
      focusFrame = window.requestAnimationFrame(() => {
        const row = [...(treeRef.current?.querySelectorAll<HTMLElement>('[data-workspace-path]') ?? [])]
          .find((item) => item.dataset.workspacePath === path)
        handled.current = { scope, nonce, path }
        if (row?.dataset.selected !== 'true') return
        row.scrollIntoView?.({ block: 'center' })
        row.focus({ preventScroll: true })
      })
    })
    return () => {
      window.cancelAnimationFrame(renderFrame)
      window.cancelAnimationFrame(focusFrame)
    }
  }, [available, expose, nonce, path, scope, select, treeRef])
}
