import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { api, APIError } from '../../../lib/transport/http/api'
import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { useGitLiveRefresh } from '../../../lib/git/workflow/useGitLiveRefresh'
import { loadEditorGitState, loadEditorGitDiff, type EditorGitFile } from '../../../lib/editor/git'
import { useExplorerVisibility } from './visibility'
import { useExplorerSelection } from './selection'
import { useExplorerActions } from './actions'
import { EditorDiffDialog } from '../../editor/dialogs'
import type { FileEntry, GitFileDiff, Session } from '../../../types'
import { ContextMenu as WorkbenchContextMenu } from '../../presentation/menus'
import { Icon } from '../../presentation/chrome/Icon'
import { filterTree, allDirectories } from './filterTree'
import { ProjectExplorerHeader } from './ProjectExplorerHeader'
import { ProjectExplorerTree } from './ProjectExplorerTree'
import { buildTree, canOpenGitDiff, changedDirectoryCounts, findNode, withAncestors, type ContextMenu, type TreeNode } from './projectExplorerModel'

export function AgentProjectExplorer({ session, onOpen, onError, onClose, revealPath, revealNonce = 0 }: {
  session: Session
  onOpen: (path: string) => void
  onError: (message: string) => void
  onClose: () => void
  revealPath?: string
  revealNonce?: number
}) {
  const { signature: visibility } = useExplorerVisibility(session.project_path)
  const [truncated, setTruncated] = useState(false)
  const [entries, setEntries] = useState<FileEntry[]>([])
  const [gitFiles, setGitFiles] = useState<EditorGitFile[]>([])
  const [gitDiff, setGitDiff] = useState<GitFileDiff>()
  const [gitDiffLoadingPath, setGitDiffLoadingPath] = useState<string>()
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [focusedPath, setFocusedPath] = useState<string>()
  const [menu, setMenu] = useState<ContextMenu>()
  const [query, setQuery] = useState('')
  const [changesOnly, setChangesOnly] = useState(false)
  const [gitWarnings, setGitWarnings] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const refreshGeneration = useRef(0)
  const treeRef = useRef<HTMLDivElement>(null)
  const allTree = useMemo(() => buildTree(entries), [entries])
  const tree = useMemo(() => filterTree(allTree, query, changesOnly, gitFiles), [allTree, query, changesOnly, gitFiles])
  const gitByPath = useMemo(() => new Map(gitFiles.map((file) => [file.path, file])), [gitFiles])
  const gitDirectoryCounts = useMemo(() => changedDirectoryCounts(gitFiles), [gitFiles])
  const hiddenGitFiles = useMemo(() => {
    const visible = new Set(entries.map((entry) => entry.path))
    return gitFiles.filter((file) => !visible.has(file.path))
  }, [entries, gitFiles])
  const gitTotals = useMemo(() => gitFiles.reduce((totals, file) => ({ additions: totals.additions + (file.additions || 0), deletions: totals.deletions + (file.deletions || 0) }), { additions: 0, deletions: 0 }), [gitFiles])
  const gitDiffFile = useMemo(() => gitDiff?.diff ? { path: gitDiff.path, additions: 0, deletions: 0, diff: gitDiff.diff } : undefined, [gitDiff?.path, gitDiff?.diff])
  const focused = useMemo(() => focusedPath ? findNode(allTree, focusedPath) : undefined, [allTree, focusedPath])

  const refresh = useCallback(async (showLoading = true) => {
    const generation = ++refreshGeneration.current
    if (showLoading) setLoading(true)
    try {
      const result = await api.listFiles(session.id, visibility ? visibility.split(',') : [])
      if (generation !== refreshGeneration.current) return
      setEntries(result.files); setTruncated(Boolean(result.truncated))
    }
    catch (error) { if (generation === refreshGeneration.current) onError(messageOf(error)) }
    if (generation !== refreshGeneration.current) return
    try {
      const snapshot = await loadEditorGitState(session.id)
      if (generation !== refreshGeneration.current) return
      setGitFiles(snapshot.files); setGitWarnings(snapshot.unavailable)
    } catch {
      if (generation === refreshGeneration.current) setGitFiles([])
    } finally {
      if (generation === refreshGeneration.current) setLoading(false)
    }
  }, [session.id, visibility, onError])
  const refreshQuietly = useCallback(() => refresh(false), [refresh])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => { setFocusedPath(undefined) }, [session.project_path])
  useEffect(() => {
    const sync = () => { if (document.visibilityState === 'visible') void refreshQuietly() }
    window.addEventListener('wharnex:git-working-tree-changed', sync)
    return () => window.removeEventListener('wharnex:git-working-tree-changed', sync)
  }, [refreshQuietly])
  useGitLiveRefresh(session.id, refreshQuietly)
  useEffect(() => {
    if (!revealPath || !findNode(allTree, revealPath)) return
    setQuery(''); setChangesOnly(false)
    setFocusedPath(revealPath)
    setExpanded((current) => withAncestors(current, revealPath))
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const row = [...(treeRef.current?.querySelectorAll<HTMLElement>('[data-workspace-path]') || [])].find((item) => item.dataset.workspacePath === revealPath)
      row?.scrollIntoView({ block: 'center' })
      row?.focus({ preventScroll: true })
    }))
  }, [allTree, revealNonce, revealPath])
  const dismissMenu = useCallback(() => setMenu(undefined), [])

  function toggle(path: string) {
    setFocusedPath(path)
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(path)) next.delete(path); else next.add(path)
      return next
    })
  }

  const selection = useExplorerSelection(session.project_path, allTree, treeRef, setFocusedPath)
  const actions = useExplorerActions({ session, entries, focused, selected:selection.nodes, refresh, onOpen, onError, onFocus:path => {if (path) selection.select(path); else setFocusedPath(undefined);setQuery('');setChangesOnly(false)}, onExpand:setExpanded })

  async function openGitDiff(path: string) {
    setGitDiffLoadingPath(path)
    try { setGitDiff(await loadEditorGitDiff(session.id, gitByPath.get(path) || {path,kind:'change',status:'modified'})) }
    catch (error) { onError(messageOf(error)) }
    finally { setGitDiffLoadingPath(undefined) }
  }

  function contextMenu(event: MouseEvent, node: TreeNode) {
    event.preventDefault(); event.stopPropagation()
    selection.context(node.path)
    setMenu({ x: event.clientX, y: event.clientY, node })
  }

  return <section className="agent-project-explorer flex h-full min-h-0 flex-col bg-whx-bg text-whx-soft" aria-label={uiText('Explorador do projeto')}>
    {truncated && <p role="status" className="m-0 border-b border-whx-border-soft px-3 py-1 text-whx-caption text-whx-faint">{uiText('Generated files limited to 5,000 items. Hide some folders to see others.')}</p>}
    <ProjectExplorerHeader projectPath={session.project_path} expanded={Boolean(expanded.size)} loading={loading} onCreateFile={() => void actions.create('file')} onCreateFolder={() => void actions.create('directory')} onCollapse={() => setExpanded(new Set())} onRefresh={() => void refresh()} onClose={onClose} canPaste={actions.canPaste} onPasteRoot={() => void actions.paste({name:'',path:'',kind:'directory',children:[]})} query={query} onQuery={setQuery} changesOnly={changesOnly} onChangesOnly={() => setChangesOnly(value => !value)}/>
    <div className="flex h-7 shrink-0 items-center gap-3 border-b border-whx-border-soft px-3 text-[calc(10px*var(--ui-font-scale))] text-whx-faint">
      <span className="inline-flex items-center gap-1.5" title={uiText('Ficheiros visíveis no projeto')}><Icon name="file" size={12}/>{entries.filter((entry) => entry.kind === 'file').length}</span>
      <span className="ml-auto inline-flex items-center gap-1.5" role="group" aria-label={uiText('Resumo das alterações Git')} title={formatMessage('{count} ficheiros alterados', { count: gitFiles.filter(file => file.kind !== 'submodule' && file.kind !== 'embedded_repository').length })}><Icon name="git" size={12}/><strong className="font-mono font-medium text-whx-soft">{gitFiles.filter(file => file.kind !== 'submodule' && file.kind !== 'embedded_repository').length}<span className="sr-only"> {uiText('alterados')}</span></strong>{gitFiles.length > 0 && <><span className="font-mono text-whx-success">+{gitTotals.additions}</span><span className="font-mono text-whx-danger">−{gitTotals.deletions}</span></>}</span>
    </div>
    <div className="flex min-h-0 flex-1 flex-col" onFocusCapture={event => { const path = (event.target as HTMLElement).closest<HTMLElement>('[data-workspace-path]')?.dataset.workspacePath; if (path) setFocusedPath(path) }} onClickCapture={event => {
      const row = (event.target as HTMLElement).closest<HTMLElement>('[data-workspace-path]')
      if (!row?.dataset.workspacePath) return
      selection.select(row.dataset.workspacePath,event)
      if (event.ctrlKey || event.metaKey || event.shiftKey) { event.preventDefault(); event.stopPropagation(); row.focus() }
    }}>
    <ProjectExplorerTree selectedPaths={selection.paths} tree={tree} hiddenGitFiles={hiddenGitFiles.filter(file => file.path.toLowerCase().includes(query.toLowerCase()))} expanded={query || changesOnly ? allDirectories(tree) : expanded} focusedPath={focusedPath} gitByPath={gitByPath} gitDirectoryCounts={gitDirectoryCounts} loading={loading} gitDiffLoadingPath={gitDiffLoadingPath} treeRef={treeRef} onKeyDown={(event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') { event.preventDefault(); selection.all() }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'x') { event.preventDefault(); void actions.copy(undefined,true) }
      if (event.key === 'F2' && focused) { event.preventDefault(); void actions.rename() }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') { event.preventDefault(); if (event.shiftKey) void actions.copyPath(); else actions.copy() }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') { event.preventDefault(); void actions.paste() }
      if (event.key === 'Delete' && focused) { event.preventDefault(); void actions.remove() }
    }} onToggle={toggle} onOpen={onOpen} onFocus={setFocusedPath} onContextMenu={contextMenu} onOpenGitDiff={(path) => void openGitDiff(path)}/>
    </div>
    {menu && <WorkbenchContextMenu x={menu.x} y={menu.y} label={formatMessage('Ações de {path}', { path: menu.node.path })} onClose={dismissMenu} actions={[
      ...(menu.node.kind === 'file' ? [{ id: 'open', label: uiText('Abrir no Editor'), icon: 'file' as const, run: () => onOpen(menu.node.path) }] : []),
      ...(canOpenGitDiff(gitByPath.get(menu.node.path)) ? [{ id: 'git', label: uiText('Ver alterações Git'), icon: 'git' as const, run: () => { void openGitDiff(menu.node.path) } }] : []),
      { id:'copy-item',label:uiText('Copy'),icon:'copy',disabled:actions.busy,run:()=>actions.copy(menu.node) },
      { id:'cut-item',label:uiText('Cut'),icon:'copy',disabled:actions.busy,run:()=>{void actions.copy(menu.node,true)} },
      { id:'reveal-system',label:uiText('Show in system file manager'),icon:'folder',disabled:!actions.canReveal,run:()=>{void actions.revealInSystem(menu.node)} },
      { id:'paste',label:uiText('Paste here'),icon:'clipboard',disabled:actions.busy || !actions.canPaste,run:()=>{void actions.paste(menu.node)} },
      { id:'duplicate',label:uiText('Duplicate'),icon:'copy',disabled:actions.busy,run:()=>{void actions.duplicate(menu.node)} },
      { id:'copy-path',label:uiText('Copy full path'),icon:'copy',separator:true,run:()=>{void actions.copyPath(menu.node)} },
      { id:'copy-relative',label:uiText('Copy relative path'),run:()=>{void actions.copyPath(menu.node,false)} },
      { id: 'rename', label: uiText('Renomear'), icon: 'rename', disabled:actions.busy, run: () => { void actions.rename(menu.node) } },
      { id: 'delete', label: uiText('Eliminar'), icon: 'trash', disabled:actions.busy, separator: true, danger: true, run: () => { void actions.remove(menu.node) } },
    ]}/>}
    {actions.notice && <div role="status" className="shrink-0 border-t border-whx-border-soft px-3 py-2 text-whx-caption text-whx-faint">{actions.notice}</div>}
    {gitWarnings.length > 0 && <div role="status" className="shrink-0 px-3 py-2 text-whx-caption text-whx-warning" title={gitWarnings.join(', ')}>{formatMessage('Git unavailable in {count} repositories', { count: gitWarnings.length })}</div>}
    {actions.dialog}
    {gitDiff && <EditorDiffDialog sessionID={session.id} path={gitDiff.path} file={gitDiffFile} description={gitByPath.get(gitDiff.path)?.repository || 'Working tree compared with HEAD'} onClose={() => setGitDiff(undefined)}/>}

  </section>
}

function messageOf(error: unknown) { if (error instanceof APIError || error instanceof Error) return error.message; return uiText('Erro inesperado') }
