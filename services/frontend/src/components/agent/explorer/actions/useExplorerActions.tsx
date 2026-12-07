import { useState } from 'react'
import { api } from '../../../../lib/transport/http/api'
import { useFileClipboard } from './useFileClipboard'
import { absoluteWorkspacePath, copyEditorText, canRevealNativeFile, revealNativeFile } from '../../../../lib/editor/files'
import type { FileEntry, Session } from '../../../../types'
import { parentPath, withAncestors, type TreeNode, type WorkspaceMutation } from '../projectExplorerModel'
import { useExplorerDialogs } from './useExplorerDialogs'

type Props = { session: Session; entries: FileEntry[]; focused?: TreeNode; selected?: TreeNode[]; refresh: () => Promise<void>; onOpen: (path: string) => void; onError: (message: string) => void; onFocus: (path: string | undefined) => void; onExpand: (updater: (current: Set<string>) => Set<string>) => void }
export function useExplorerActions({ session, entries, focused, selected = [], refresh, onOpen, onError, onFocus, onExpand }: Props) {
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const { ask, dialog } = useExplorerDialogs(session.project_path)
  const folder = (node = focused) => !node ? '' : node.kind === 'directory' ? node.path : parentPath(node.path)
  async function perform(run: () => Promise<void>) {
    if (busy) return
    setBusy(true); setNotice('')
    try { await run() } catch (error) { onError(error instanceof Error ? error.message : 'File operation failed') } finally { await refresh(); setBusy(false) }
  }
  function publish(detail: WorkspaceMutation) { window.dispatchEvent(new CustomEvent('wharnex:workspace-files-changed', { detail: { ...detail, projectPath: session.project_path } })) }
  function reveal(path: string) { onFocus(path); onExpand(current => withAncestors(current, path)) }
  async function create(kind: 'file' | 'directory') {
    if (busy) return
    const parent = folder()
    const name = await ask({ title: kind === 'file' ? 'New file' : 'New folder', parent, initial: '', confirm: 'Create' })
    if (!name) return
    const path = parent ? `${parent}/${name}` : name
    await perform(async () => { await api.createWorkspacePath(session.id,path,kind); publish({kind:'create',path}); reveal(path); if (kind === 'file') onOpen(path) })
  }
  async function rename(node = focused) {
    if (busy) return
    if (!node) return
    const parent = parentPath(node.path)
    await ask({ title: 'Rename', parent, initial: node.name, confirm: 'Rename', submit: async name => {
      if (name === node.name) return
      const to = parent ? `${parent}/${name}` : name
      await api.renameWorkspacePath(session.id, node.path, to)
      publish({ kind: 'rename', from: node.path, to })
      reveal(to)
      void refresh()
    } })
  }
  async function remove(node = focused) {
    if (busy) return
    if (!node || !await ask({ title:'Delete item?', parent:node.path, initial:'', confirm:'Delete permanently', deleting:true, directory:node.kind==='directory' })) return
    await perform(async () => { await api.deleteWorkspacePath(session.id,node.path); publish({kind:'delete',path:node.path}); onFocus(parentPath(node.path) || undefined) })
  }
  const clipboard = useFileClipboard({ session, entries, focused, selected, busy, ask, perform, publish, reveal, notice:setNotice, fail:onError })
  async function revealInSystem(node = focused) {
    if (!node) return
    try { await revealNativeFile(session.project_path,node.path) }
    catch (error) { onError(error instanceof Error ? error.message : 'Could not open the system file manager') }
  }
  async function copyPath(node = focused, absolute = true) {
    if (!node) return
    try { await copyEditorText(absolute ? absoluteWorkspacePath(session.project_path,node.path) : node.path); setNotice(absolute ? 'Full path copied' : 'Relative path copied') } catch (error) { onError(error instanceof Error ? error.message : 'Could not copy path') }
  }
  return { create, rename, remove, ...clipboard, copyPath, revealInSystem, canReveal:canRevealNativeFile(), busy, notice, dialog }
}
