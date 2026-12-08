import { useState, useRef, useEffect, useCallback, type MouseEvent, type RefObject } from 'react'
import { findNode, type TreeNode } from '../projectExplorerModel'

export function useExplorerSelection(scope: string, tree: TreeNode[], treeRef: RefObject<HTMLDivElement | null>, focus: (path: string) => void) {
  const [paths, setPaths] = useState(new Set<string>())
  const anchor = useRef<string>('')
  useEffect(() => { setPaths(new Set()); anchor.current = '' }, [scope])
  const visible = useCallback(() => [...(treeRef.current?.querySelectorAll<HTMLElement>('[data-workspace-path]') || [])].map(row => row.dataset.workspacePath!), [treeRef])
  const select = useCallback((path: string, event?: Pick<MouseEvent, 'shiftKey' | 'ctrlKey' | 'metaKey'>) => {
    focus(path)
    if (event?.shiftKey && anchor.current) {
      const rows = visible(), a = rows.indexOf(anchor.current), b = rows.indexOf(path)
      if (a >= 0 && b >= 0) { setPaths(new Set(rows.slice(Math.min(a, b), Math.max(a, b) + 1))); return }
    }
    anchor.current = path
    setPaths(current => {
      if (!event?.ctrlKey && !event?.metaKey) return new Set([path])
      const next = new Set(current)
      if (next.has(path)) next.delete(path); else next.add(path)
      return next
    })
  }, [focus, visible])
  function context(path: string) { if (!paths.has(path)) select(path); else focus(path) }
  const nodes = [...paths].map(path => findNode(tree, path)).filter((node): node is TreeNode => Boolean(node))
  return { paths, nodes, select, context, all: () => setPaths(new Set(visible())) }
}
