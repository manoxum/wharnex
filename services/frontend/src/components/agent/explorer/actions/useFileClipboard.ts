import { useState } from 'react'
import { api } from '../../../../lib/transport/http/api'
import { request } from '../../../../lib/transport/http/apiRequest'
import { copyNativeFiles } from '../../../../lib/editor/files'
import { parentPath, type TreeNode, type WorkspaceMutation } from '../projectExplorerModel'
import type { FileEntry, Session } from '../../../../types'
import type { NameRequest } from './NameDialog'

type Props = {
  session: Session; entries: FileEntry[]; focused?: TreeNode; selected: TreeNode[]; busy: boolean
  ask: (request: NameRequest) => Promise<string | undefined>
  perform: (run: () => Promise<void>) => Promise<void>
  publish: (mutation: WorkspaceMutation) => void; reveal: (path: string) => void
  notice: (message: string) => void; fail: (message: string) => void
}
export function useFileClipboard({ session, entries, focused, selected, busy, ask, perform, publish, reveal, notice, fail }: Props) {
  const [clipboard, setClipboard] = useState<{ project: string; nodes: TreeNode[]; cut: boolean }>()
  async function copy(node = focused, cut = false) {
    if ((!node && !selected.length) || busy) return
    const candidates = selected.length ? selected : node ? [node] : []
    const nodes = candidates.filter(item => !candidates.some(parent => parent.kind === 'directory' && item.path.startsWith(parent.path + '/')))
    setClipboard({ project: session.project_path, nodes, cut })
    try {
      const native = await copyNativeFiles(session.project_path, nodes.map(item => item.path), cut ? 'cut' : 'copy')
      notice(`${nodes.length} item(s) ${cut ? 'ready to move' : 'copied'}. ${native ? 'Available on the system clipboard.' : 'Paste within Wharnex. Reopen Desktop for system clipboard support.'}`)
    } catch (error) { fail(`${error instanceof Error ? error.message : 'System clipboard unavailable'}. Paste within Wharnex is still available.`) }
  }
  function suggested(node: TreeNode, parent: string, occupied: Set<string>) {
    const dot = node.kind === 'file' ? node.name.lastIndexOf('.') : -1
    const stem = dot > 0 ? node.name.slice(0, dot) : node.name
    const ext = dot > 0 ? node.name.slice(dot) : ''
    const path = (name: string) => parent ? `${parent}/${name}` : name
    let name = `${stem} copy${ext}`, index = 2
    while (occupied.has(path(name))) name = `${stem} copy ${index++}${ext}`
    return name
  }
  async function paste(node = focused, duplicate?: TreeNode) {
    const source = duplicate ? { nodes: [duplicate], cut: false } : clipboard?.project === session.project_path ? clipboard : undefined
    if (!source || busy) return
    const parent = duplicate ? parentPath(duplicate.path) : node?.kind === 'directory' ? node.path : node ? parentPath(node.path) : ''
    if (source.nodes.some(item => item.kind === 'directory' && (parent === item.path || parent.startsWith(item.path + '/')))) { fail('A folder cannot be pasted inside itself.'); return }
    const occupied = new Set(entries.map(entry => entry.path))
    const targets = source.nodes.map(item => {
      const current = parent ? `${parent}/${item.name}` : item.name
      const name = duplicate || (occupied.has(current) && !(source.cut && current === item.path)) ? suggested(item, parent, occupied) : item.name
      const to = parent ? `${parent}/${name}` : name
      occupied.add(to)
      return { item, to, name }
    })
    if (targets.length === 1) {
      const target = targets[0]
      const name = await ask({ title: duplicate ? 'Duplicate item' : source.cut ? 'Move item' : 'Paste item', parent, initial: target.name, confirm: duplicate ? 'Duplicate' : source.cut ? 'Move' : 'Paste', description: source.cut ? 'The original item moves only after confirmation.' : 'Copies saved contents. The original item is kept.' })
      if (!name) return
      target.to = parent ? `${parent}/${name}` : name
    }
    await perform(async () => {
      let count = 0
      for (const { item, to } of targets) {
        if (!(source.cut && item.path === to)) {
          if (source.cut) await api.renameWorkspacePath(session.id, item.path, to)
          else await request(`/api/sessions/${session.id}/files/copy`, { method: 'POST', body: JSON.stringify({ from: item.path, to }) })
          publish(source.cut ? { kind: 'rename', from: item.path, to } : { kind: 'create', path: to })
          reveal(to)
        }
        count++
        if (source.cut) setClipboard(current => current ? { ...current, nodes: current.nodes.filter(node => node.path !== item.path) } : current)
        notice(`${count} of ${targets.length} item(s) ${source.cut ? 'moved' : 'copied'}.`)
      }
    })
  }
  return { copy, paste: (node?: TreeNode) => paste(node), duplicate: (node = focused) => node ? paste(undefined, node) : undefined, canPaste: clipboard?.project === session.project_path && Boolean(clipboard.nodes.length) }
}
