import { useState } from 'react'
import { api } from '../../../../lib/transport/http/api'
import { request } from '../../../../lib/transport/http/apiRequest'
import { absoluteWorkspacePath, copyEditorText } from '../../../../lib/editor/files'
import type { FileEntry, Session } from '../../../../types'
import { parentPath, withAncestors, type TreeNode, type WorkspaceMutation } from '../projectExplorerModel'
import { useExplorerDialogs } from './useExplorerDialogs'

type Props = { session: Session; entries: FileEntry[]; focused?: TreeNode; refresh: () => Promise<void>; onOpen: (path: string) => void; onError: (message: string) => void; onFocus: (path: string | undefined) => void; onExpand: (updater: (current: Set<string>) => Set<string>) => void }
export function useExplorerActions({ session, entries, focused, refresh, onOpen, onError, onFocus, onExpand }: Props) {
  const [copied, setCopied] = useState<{project:string;node:TreeNode}>()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const { ask, dialog } = useExplorerDialogs(session.project_path)
  const folder = (node = focused) => !node ? '' : node.kind === 'directory' ? node.path : parentPath(node.path)
  async function perform(run: () => Promise<void>) {
    if (busy) return
    setBusy(true); setNotice('')
    try { await run(); await refresh() } catch (error) { onError(error instanceof Error ? error.message : 'File operation failed') } finally { setBusy(false) }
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
    const name = await ask({ title:'Rename', parent, initial:node.name, confirm:'Rename' })
    if (!name || name === node.name) return
    const to = parent ? `${parent}/${name}` : name
    await perform(async () => { await api.renameWorkspacePath(session.id,node.path,to); publish({kind:'rename',from:node.path,to}); reveal(to) })
  }
  async function remove(node = focused) {
    if (busy) return
    if (!node || !await ask({ title:'Delete item?', parent:node.path, initial:'', confirm:'Delete permanently', deleting:true, directory:node.kind==='directory' })) return
    await perform(async () => { await api.deleteWorkspacePath(session.id,node.path); publish({kind:'delete',path:node.path}); onFocus(parentPath(node.path) || undefined) })
  }
  function copy(node = focused) { if (node) { setCopied({project:session.project_path,node}); setNotice(`Copied ${node.name}. Choose a destination folder and paste.`) } }
  function suggested(node: TreeNode, parent = parentPath(node.path)) {
    const dot = node.kind === 'file' ? node.name.lastIndexOf('.') : -1
    const stem = dot > 0 ? node.name.slice(0,dot) : node.name
    const extension = dot > 0 ? node.name.slice(dot) : ''
    let candidate = `${stem} copy${extension}`; let index = 2
    const names = new Set(entries.filter(entry => parentPath(entry.path) === parent).map(entry => entry.name))
    while (names.has(candidate)) candidate = `${stem} copy ${index++}${extension}`
    return candidate
  }
  async function paste(node = focused, source = copied?.project === session.project_path ? copied.node : undefined, duplicate = false) {
    if (!source || busy) return
    const parent = duplicate ? parentPath(source.path) : folder(node)
    const initial = duplicate || entries.some(entry => entry.path === (parent ? `${parent}/${source.name}` : source.name)) ? suggested(source,parent) : source.name
    const name = await ask({ title: duplicate ? 'Duplicate item' : 'Paste item', parent, initial, confirm: duplicate ? 'Duplicate' : 'Paste', description:'Copies saved contents. The original item is kept.' })
    if (!name) return
    const to = parent ? `${parent}/${name}` : name
    await perform(async () => { await request(`/api/sessions/${session.id}/files/copy`,{method:'POST',body:JSON.stringify({from:source.path,to})}); publish({kind:'create',path:to}); reveal(to); setNotice(`${source.kind === 'directory' ? 'Folder' : 'File'} copied to ${to}`) })
  }
  async function copyPath(node = focused, absolute = true) {
    if (!node) return
    try { await copyEditorText(absolute ? absoluteWorkspacePath(session.project_path,node.path) : node.path); setNotice(absolute ? 'Full path copied' : 'Relative path copied') } catch (error) { onError(error instanceof Error ? error.message : 'Could not copy path') }
  }
  return { create, rename, remove, copy, paste, duplicate:(node = focused) => paste(undefined,node,true), copyPath, canPaste:Boolean(copied?.project === session.project_path), busy, notice, dialog }
}
