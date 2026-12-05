import { TerminalSurfaceActions } from './chrome'
import { TerminalTabBar } from './TerminalTabBar'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session, TerminalRunRequest } from '../../../types'
import { InteractiveTerminal, type ConnectionStatus } from './InteractiveTerminal'
import { api } from '../../../lib/transport/http/api'
import { freshTerminalTab, loadTerminalWorkspace, saveTerminalWorkspace, terminalTabsFromMemory, TERMINALS_EXPIRED_EVENT, type PersistedTerminalTab } from './terminalWorkspaceState'
import { inDirectory } from './terminalWorkspaceHelpers'
import { publishTerminalRuntime } from '../runtime/terminalRuntime'
type TerminalTab = PersistedTerminalTab & { session: Session; reconnectNonce: number; status: ConnectionStatus }
export function TerminalWorkspace({ session, height, visible, runRequest, onHeight, onError, fill = false, onDetachTerminal, onSplitTerminal, panelAction }: {
  session: Session
  height: number
  visible: boolean
  runRequest?: TerminalRunRequest
  onHeight: (value: number) => void
  onError: (message: string) => void
  panelAction?: ReactNode
  fill?: boolean
  onDetachTerminal?: () => void
  onSplitTerminal?: (direction: 'vertical' | 'horizontal') => void
}) {
  const initialMemory = useRef(loadTerminalWorkspace(session.project_path))
  const nextID = useRef(Math.max(2, initialMemory.current.nextID))
  const [tabs, setTabs] = useState<TerminalTab[]>(() => terminalTabsFromMemory(session, initialMemory.current.tabs))
  const [activeID, setActiveID] = useState(() => initialMemory.current.tabs.some((tab) => tab.id === initialMemory.current.activeID) ? initialMemory.current.activeID : terminalTabsFromMemory(session, initialMemory.current.tabs)[0].id)
  const [editingID, setEditingID] = useState<number>()
  const [editingLabel, setEditingLabel] = useState('')
  const runTargetRef = useRef<{ requestID: number; tabID: number } | undefined>(undefined)
  const projectPathRef = useRef(session.project_path)
  const sessionIDRef = useRef(session.id)
  useEffect(() => {
    const expire = () => {
      const id = nextID.current++
      setTabs([freshTerminalTab(session, id)])
      setActiveID(id)
    }
    window.addEventListener(TERMINALS_EXPIRED_EVENT, expire)
    return () => window.removeEventListener(TERMINALS_EXPIRED_EVENT, expire)
  }, [session])
  useEffect(() => {
    if (projectPathRef.current !== session.project_path) {
      projectPathRef.current = session.project_path
      sessionIDRef.current = session.id
      const memory = loadTerminalWorkspace(session.project_path)
      const restored = terminalTabsFromMemory(session, memory.tabs)
      setTabs(restored)
      setActiveID(restored.some((tab) => tab.id === memory.activeID) ? memory.activeID : restored[0].id)
      setEditingID(undefined)
      setEditingLabel('')
      nextID.current = Math.max(memory.nextID, ...restored.map((tab) => tab.id + 1))
      return
    }
    if (sessionIDRef.current === session.id) return
    sessionIDRef.current = session.id
    setTabs((items) => items.map((item) => ({ ...item, session, reconnectNonce: item.reconnectNonce + 1, status: 'connecting' })))
  }, [session])
  useEffect(() => {
    saveTerminalWorkspace(session.project_path, { activeID, nextID: nextID.current, tabs })
  }, [activeID, session.project_path, tabs])
  useEffect(() => publishTerminalRuntime(session.project_path, tabs), [session.project_path, tabs])
  useEffect(() => () => publishTerminalRuntime(session.project_path, []), [session.project_path])
  useEffect(() => {
    if (!runRequest || runTargetRef.current?.requestID === runRequest.id) return
    if (!runRequest.openNew) {
      runTargetRef.current = { requestID: runRequest.id, tabID: activeID }
      if (runRequest.cwd) setTabs((items) => items.map((item) => item.id === activeID ? { ...item, cwd: runRequest.cwd } : item))
      return
    }
    const id = nextID.current++
    runTargetRef.current = { requestID: runRequest.id, tabID: id }
    setTabs((items) => [...items, freshTerminalTab(session, id, runRequest.label || `Terminal ${id}`, runRequest.cwd || '.')])
    setActiveID(id)
  }, [activeID, runRequest, session])
  function addTerminal() {
    const id = nextID.current++
    setTabs((items) => [...items, freshTerminalTab(session, id)])
    setActiveID(id)
  }

  function closeTerminal(id: number) {
    const index = tabs.findIndex((item) => item.id === id)
    if (index < 0) return
    const closing = tabs[index]
    if (closing.terminalID) void api.closeTerminal(closing.session.id, closing.terminalID).catch((error) => onError(error instanceof Error ? error.message : 'Erro ao fechar terminal'))
    const remaining = tabs.filter((item) => item.id !== id)
    if (editingID === id) setEditingID(undefined)
    if (!remaining.length) {
      const replacementID = nextID.current++
      setTabs([freshTerminalTab(session, replacementID)])
      setActiveID(replacementID)
      return
    }
    setTabs(remaining)
    if (activeID === id) setActiveID(remaining[Math.min(index, remaining.length - 1)].id)
  }

  function beginRename(tab: TerminalTab) {
    setActiveID(tab.id)
    setEditingID(tab.id)
    setEditingLabel(tab.label)
  }

  function finishRename(id: number) {
    const label = editingLabel.trim()
    if (label) setTabs((items) => items.map((item) => item.id === id ? { ...item, label } : item))
    setEditingID(undefined)
    setEditingLabel('')
  }

  function reconnectActive() {
    setTabs((items) => items.map((item) => item.id === activeID ? { ...item, reconnectNonce: item.reconnectNonce + 1, status: 'connecting' } : item))
  }

  function updateStatus(id: number, status: ConnectionStatus) {
    setTabs((items) => items.map((item) => item.id === id && item.status !== status ? { ...item, status } : item))
  }

  function updateSnapshot(id: number, snapshot: { cwd: string; history: string; viewportY: number }) {
    setTabs((items) => items.map((item) => item.id === id ? { ...item, ...snapshot } : item))
  }

  function updateTerminalID(id: number, terminalID: string) {
    setTabs((items) => items.map((item) => item.id !== id || item.terminalID === terminalID ? item : terminalID ? { ...item, terminalID } : { ...item, terminalID: '', history: '', viewportY: 0, reconnectNonce: item.reconnectNonce + 1, status: 'connecting' }))
  }

  const activeTab = tabs.find((item) => item.id === activeID)

  return <section className={`terminal-workspace grid-rows-[34px_minmax(0,1fr)] [:root[data-density=compact]_&]:grid-rows-[26px_minmax(0,1fr)] ${fill ? 'terminal-workspace-fill' : ''} ${visible ? '' : 'terminal-workspace-hidden'}`} style={{ height: fill ? '100%' : height }} aria-hidden={!visible}>
    <div className="terminal-tabbar flex min-h-[34px] min-w-0 items-stretch justify-between border-b border-solid border-[var(--theme-border-soft)] bg-[color-mix(in_srgb,var(--theme-bg)_82%,var(--theme-surface))]">
      <TerminalTabBar tabs={tabs} activeID={activeID} editingID={editingID} editingLabel={editingLabel} onSelect={setActiveID} onBeginRename={beginRename} onEditingLabel={setEditingLabel} onFinishRename={finishRename} onCancelRename={() => { setEditingID(undefined); setEditingLabel('') }} onClose={closeTerminal} onDetach={onDetachTerminal}/>
      <TerminalSurfaceActions key={session.project_path} status={activeTab?.status} panelAction={panelAction} height={height} onAdd={addTerminal} onReconnect={reconnectActive} onHeight={onHeight} onSplit={onSplitTerminal} onDetach={onDetachTerminal}/>
    </div>
    <div className="terminal-instances">
      {tabs.map((tab) => {
        const sameProjectRefresh = tab.session.project_path === session.project_path && tab.session.id !== session.id
        return <div className={`terminal-instance ${tab.id === activeID ? 'active' : ''}`} key={tab.id}>
        <InteractiveTerminal
          session={sameProjectRefresh ? session : tab.session}
          height={Math.max(155, height - 30)}
          visible={visible && tab.id === activeID}
          reconnectNonce={tab.reconnectNonce + (sameProjectRefresh ? 1 : 0)}
          cwd={tab.cwd}
          terminalID={tab.terminalID}
          onTerminalIDChange={(terminalID) => updateTerminalID(tab.id, terminalID)}
          initialHistory={tab.history}
          initialViewportY={tab.viewportY}
          onSnapshot={(snapshot) => updateSnapshot(tab.id, snapshot)}
          onStatusChange={(status) => updateStatus(tab.id, status)}
          runRequest={runRequest && runTargetRef.current?.requestID === runRequest.id && runTargetRef.current.tabID === tab.id ? { ...runRequest, command: inDirectory(runRequest.cwd, runRequest.command) } : undefined}
          onError={onError}
        />
      </div>})}
    </div>
  </section>
}
