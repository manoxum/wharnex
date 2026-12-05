import type { GitWorkingFile } from '../../../types'
import type { TreeNode } from './projectExplorerModel'
export function filterTree(nodes: TreeNode[], query: string, changed: boolean, files: GitWorkingFile[]): TreeNode[] {
  const needle = query.trim().toLowerCase()
  const paths = new Set(files.map(file => file.path))
  function visit(items: TreeNode[]): TreeNode[] {
    return items.flatMap(node => {
      const children = visit(node.children)
      const matches = node.path.toLowerCase().includes(needle)
      const dirty = paths.has(node.path)
      if (node.kind === 'directory') return children.length || matches && (!changed || dirty) ? [{...node,children}] : []
      return matches && (!changed || dirty) ? [node] : []
    })
  }
  return visit(nodes)
}
export function allDirectories(nodes: TreeNode[]): Set<string> {
  return new Set(nodes.flatMap(node => node.kind === 'directory' ? [node.path,...allDirectories(node.children)] : []))
}
