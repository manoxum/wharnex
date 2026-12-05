/** Project selection reuses the current renderer's opening flow; embedded windows defer to their shell. */
export function projectFocusAction({ current, embedded, open }: { current?: string; embedded: boolean; open: (path: string) => void }) {
  return (path: string) => {
    const target = path.trim()
    if (!target || target === current) return
    if (embedded) window.parent.postMessage({ type: 'wharness:focus-project', projectPath: target }, window.location.origin)
    else open(target)
  }
}
