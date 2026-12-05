import { ToolMetrics } from '../../presentation/tools'
import { AgentRoster, RuntimeHealthPanel, agentOperationalState, agentDisplayState, statusLabel, agentProject, foreignProject, engagedTask, projectLabel, runtimeErrorMessage, useRuntimeInteraction } from './inspection'
import { AgentRuntimeDetails, AgentRuntimeHeader, stateLegend } from './presentation'
import { AgentRuntimeTabs } from './AgentRuntimeTabs'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { desktopBridge } from '../../../lib/desktop/bridge/desktop'
import { api } from '../../../lib/transport/http/api'
import type { ChatAgentTask } from '../../../types'
import { Icon } from '../../presentation/chrome/Icon'
import { ContentSkeleton } from '../../presentation/chrome/Skeleton'
import { AgentRuntimePolicies } from './AgentRuntimePolicies'
import { WorkerMirror } from '../../chatgpt/mirror/WorkerMirror'

type Runtime = DesktopAgentRuntimeState

type Snapshot = { agentId: string; dataUrl: string; capturedAt: string }

export type AgentRuntimeChatRef = { id: string; title: string; sessionId: string }

export function AgentRuntimeDrawer({ projectPath, chats = [], onGoToChat, onFocusProject, onClose, onError }: {
  projectPath: string
  // This project's own chats, used to name the chat a slot is bound to. Chats
  // belonging to other projects are deliberately absent: ADR-0044 allows a
  // shared pool to expose another project's *identity* and nothing else about
  // its work, so a foreign slot names its project instead of its conversation.
  chats?: AgentRuntimeChatRef[]
  onGoToChat?: (chatId?: string, sessionId?: string) => void
  onFocusProject?: (projectPath: string) => void
  onClose: () => void
  onError?: (message: string) => void
}) {
  const bridge = desktopBridge()?.agents
  const interactionHostRef = useRef<HTMLDivElement>(null)
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const [runtime, setRuntime] = useState<Runtime>()
  const [selectedId, setSelectedId] = useState('supervisor-1')
  const [interactionId, setInteractionId] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [taskPickerOpen, setTaskPickerOpen] = useState(false)
  const [availableTasks, setAvailableTasks] = useState<ChatAgentTask[]>([])
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([])
  const [taskAssignmentMode, setTaskAssignmentMode] = useState<'standard' | 'keep_flowing'>('standard')
  const [activeTab, setActiveTab] = useState<'agents' | 'runtime' | 'policies'>('agents')

  const refresh = useCallback(async () => {
    if (!bridge) return
    try { setRuntime(await bridge.state()) } catch (error) { onErrorRef.current?.(runtimeErrorMessage(error, 'Não foi possível carregar os agentes')) }
  }, [bridge])

  useEffect(() => {
    if (!bridge) return
    let alive = true
    void bridge.state().then((value) => { if (alive) setRuntime(value) }).catch((error) => {
      if (alive) onErrorRef.current?.(runtimeErrorMessage(error, 'Não foi possível carregar os agentes'))
    })
    const off = bridge.onState((value) => { if (alive) setRuntime(value) })
    const timer = window.setInterval(() => { void refresh() }, 5_000)
    return () => { alive = false; off(); window.clearInterval(timer) }
  }, [bridge, refresh])

  const selected = useMemo(() => runtime?.agents.find((agent) => agent.id === selectedId) || runtime?.agents[0], [runtime, selectedId])
  const running = runtime?.agents.filter((agent) => ['writing', 'listening', 'waiting', 'working', 'draining'].includes(agentOperationalState(agent).key)).length || 0
  const elsewhere = runtime?.agents.filter((agent) => foreignProject(agent, projectPath)).length || 0
  const selectedForeign = selected ? foreignProject(selected, projectPath) : ''
  const chatIndex = useMemo(() => new Map(chats.map((chat) => [chat.id, chat])), [chats])
  // A slot's chat is named only when this project owns it. A foreign slot keeps
  // its conversation to itself and is described by its project instead.
  const selectedChat = selectedForeign ? undefined : chatIndex.get(String(selected?.chat_id || ''))
  const selectedProject = selected ? agentProject(selected) : ''
  const selectedEngagedTask = selected ? engagedTask(selected) : undefined

  useEffect(() => {
    setTaskPickerOpen(false)
    setAvailableTasks([])
    setSelectedTaskIds([])
    setTaskAssignmentMode('standard')
  }, [selected?.id])

  useRuntimeInteraction({ bridge, interactionId, selected, interactionHostRef, onErrorRef, setInteractionId })

  const setWorkerKeepFlowing = async (agentId: string, enabled: boolean) => {
    if (!bridge) return
    setBusy(true)
    try { setRuntime(await bridge.setWorkerKeepFlowing(agentId, enabled)) } catch (error) { onError?.(error instanceof Error ? error.message : 'Não foi possível atualizar Keep flowing neste Worker') } finally { setBusy(false) }
  }

  const loadAssignableTasks = async () => {
    if (!selected || selected.role !== 'worker' || selected.status !== 'idle' || selected.loop_active === false || selected.task || selected.keep_flowing_active || selectedForeign) return
    setBusy(true)
    try {
      const result = await api.chatAgentTasks(true, projectPath)
      setAvailableTasks((Array.isArray(result.tasks) ? result.tasks : []).filter((task) => ['PENDING', 'WAITING'].includes(task.status) && task.attempt < task.max_attempts))
      setTaskPickerOpen(true)
    } catch (error) {
      onError?.(error instanceof Error ? error.message : 'Não foi possível carregar tarefas para este Worker')
    } finally { setBusy(false) }
  }

  const assignSelectedTasks = async () => {
    if (!selected || selected.role !== 'worker' || !selectedTaskIds.length) return
    setBusy(true)
    try {
      for (const taskId of selectedTaskIds) await api.assignChatAgentTask(taskId, selected.id, taskAssignmentMode === 'keep_flowing')
      setSelectedTaskIds([])
      setTaskPickerOpen(false)
      await refresh()
    } catch (error) {
      onError?.(error instanceof Error ? error.message : 'Não foi possível atribuir as tarefas ao Worker')
    } finally { setBusy(false) }
  }

  const enableTaskKeepFlowing = async () => {
    if (!selected?.task || selected.role !== 'worker') return
    setBusy(true)
    try {
      await api.assignChatAgentTask(selected.task.task_id, selected.id, true)
      await refresh()
    } catch (error) {
      onError?.(error instanceof Error ? error.message : 'Não foi possível ativar Keep flowing temporário nesta tarefa')
    } finally { setBusy(false) }
  }

  const capture = async () => {
    if (!bridge || !selected) return
    setBusy(true)
    try {
      const result = await bridge.snapshot(selected.id)
      setSnapshot({ agentId: selected.id, dataUrl: result.dataUrl, capturedAt: result.capturedAt })
    } catch (error) { onError?.(error instanceof Error ? error.message : 'Não foi possível capturar o navegador') } finally { setBusy(false) }
  }

  // Following a Worker only selects it for the Engine. The embedded Engine
  // surface owns openInteraction/closeInteraction, so this drawer never opens
  // a separate native monitor before forwarding the selection.
  const followWorker = () => {
    if (!bridge || !selected || selected.role !== 'worker' || !selected.browser.available || selectedForeign) return
    const agentId = selected.id
    void (async () => {
      if (interactionId === agentId) {
        await bridge.closeInteraction(agentId)
        setInteractionId(undefined)
      }
      window.dispatchEvent(new CustomEvent('wharnex:agent-follow', { detail: { agentId } }))
    })().catch((error) => onErrorRef.current?.(error instanceof Error ? error.message : 'Não foi possível encaminhar o Worker para o Engine'))
  }

  const selectRuntimeTab = (tab: 'agents' | 'runtime' | 'policies') => {
    if (tab !== 'agents') setInteractionId(undefined)
    setActiveTab(tab)
  }

  if (!bridge) return <section className="agent-runtime-drawer @container !flex !h-full !min-h-0 !flex-col !bg-whx-bg" aria-label="Gestão de agentes">
    <AgentRuntimeHeader onClose={onClose}/>
    <div className="agent-drawer-empty"><strong>Bridge preload indisponível.</strong><span>Abra esta área no Wharnex Desktop/Electron. Sem a bridge não é possível distinguir o scheduler, o backend ou os browsers dos Workers.</span></div>
  </section>

  return <section className="agent-runtime-drawer @container !flex !h-full !min-h-0 !flex-col !bg-whx-bg" aria-label="Gestão de agentes">
    <AgentRuntimeHeader onClose={onClose} onRefresh={() => void refresh()}/>
    {!runtime ? <ContentSkeleton label="A carregar instâncias do runtime" rows={6}/> : <>
      <ToolMetrics className="agent-runtime-summary" label="Capacidade dos agentes" items={[
        { label: 'instâncias', value: runtime.agents.length, icon: 'agent' },
        { label: 'ocupadas', value: running, icon: 'activity', tone: 'running' },
        { label: 'noutro projeto', value: elsewhere, icon: 'workspace' },
        { label: runtime.policies?.auto_scaled_workers ? `${runtime.configured_workers} base · +${runtime.policies.auto_scaled_workers} auto` : 'Workers', value: runtime.desired_workers, icon: 'server' },
      ]}/>

      <AgentRuntimeTabs value={activeTab} onChange={selectRuntimeTab} agents={runtime.agents.length} running={Boolean(runtime.scheduler?.running)} autoScale={runtime.policies.auto_scale}/>
      {/* The pool is shared deliberately; only the claim is scoped. Saying so
          here is what stops a busy pool from reading as a broken one. */}
      {activeTab === 'runtime' && <RuntimeHealthPanel runtime={runtime}/>}
      {activeTab === 'policies' && <div className="agent-runtime-tab-panel policies" role="tabpanel">
        <AgentRuntimePolicies runtime={runtime} onRuntime={setRuntime} onError={onError} />
      </div>}
      {activeTab === 'agents' && <div className="flex min-h-0 flex-1 flex-col" role="tabpanel">
      <details aria-label="Legenda dos estados dos agentes" className="shrink-0 border-b border-whx-border-soft px-4 py-2 text-whx-caption text-whx-faint"><summary className="cursor-pointer">Legenda dos estados dos agentes</summary><div className="flex flex-wrap gap-3 py-2">{stateLegend.map(({ key, label, hint }) => <span key={key} title={hint} className="inline-flex items-center gap-2"><i className={`agent-runtime-dot state-${key}`} aria-hidden="true"/>{label}</span>)}</div></details>
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(130px,35%)_minmax(0,1fr)] @min-[650px]:grid-cols-[minmax(210px,38%)_minmax(0,1fr)] @min-[650px]:grid-rows-1">
        <AgentRoster agents={runtime.agents} selectedId={selected?.id || ''} projectPath={projectPath} onSelect={(id) => { setSelectedId(id); setInteractionId(undefined); setSnapshot(undefined) }}/>
        {selected && <div className="agent-runtime-detail min-h-0 min-w-0 overflow-y-auto bg-whx-bg p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-whx-border-soft pb-4 text-whx-title text-whx-text [&>div]:flex [&>div]:items-center [&>div]:gap-2"><div><span className={`agent-runtime-dot state-${agentDisplayState(selected, Boolean(selectedForeign)).key}`} aria-hidden="true"/><strong>{selected.label}</strong></div><span className="rounded-md bg-whx-muted px-2 py-1 text-whx-caption text-whx-soft">{statusLabel(selected, Boolean(selectedForeign))}</span></div>
          {selected.role === 'worker' && <div className="flex flex-wrap gap-2 border-y border-whx-border-soft py-3 my-4"><button type="button" className="!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-control !px-2 !py-1.5 !text-whx-label !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40 after:content-[attr(aria-label)]" aria-pressed={selected.keep_flowing || runtime.policies.keep_flowing_global} aria-label={runtime.policies.keep_flowing_global ? 'Keep flowing · global' : selected.keep_flowing ? 'Keep flowing · ativo' : 'Keep flowing · inativo'} title={runtime.policies.keep_flowing_global ? 'Keep flowing global ativo' : selected.keep_flowing ? 'Desativar Keep flowing neste Worker' : 'Ativar Keep flowing neste Worker'} disabled={busy || runtime.policies.keep_flowing_global} onClick={() => void setWorkerKeepFlowing(selected.id, !selected.keep_flowing)}><Icon name="refresh" size={14}/></button>{selected.task && !selectedForeign && !runtime.policies.keep_flowing_global && !selected.keep_flowing && !selected.task.keep_flowing ? <button type="button" className="!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-control !px-2 !py-1.5 !text-whx-label !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40 after:content-[attr(aria-label)]" aria-label="Keep flowing nesta tarefa" title="Keep flowing nesta tarefa" disabled={busy} onClick={() => void enableTaskKeepFlowing()}><Icon name="refresh" size={14}/></button> : null}{!selected.task && selected.status === 'idle' && selected.loop_active !== false && !selected.keep_flowing_active && !selectedForeign ? <button type="button" className="!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-control !px-2 !py-1.5 !text-whx-label !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40 after:content-[attr(aria-label)]" aria-label="Selecionar tarefas" title={taskPickerOpen ? 'Fechar seleção de tarefas' : 'Selecionar tarefas'} disabled={busy} onClick={() => taskPickerOpen ? setTaskPickerOpen(false) : void loadAssignableTasks()}><Icon name="list" size={14}/></button> : null}<button type="button" className="!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-control !px-2 !py-1.5 !text-whx-label !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40 after:content-[attr(aria-label)]" aria-label="Seguir (flow)" title="Seguir Worker no flow" disabled={busy || !selected.browser.available || Boolean(selectedForeign)} onClick={followWorker}><Icon name="monitor" size={14}/></button><button type="button" className="!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-control !px-2 !py-1.5 !text-whx-label !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40 after:content-[attr(aria-label)]" aria-pressed={interactionId === selected.id} aria-label={interactionId === selected.id ? 'Terminar interação' : 'Interagir aqui'} title={interactionId === selected.id ? 'Terminar interação' : selectedEngagedTask ? 'Abrir a instância em tamanho real durante a tarefa' : 'Interagir aqui'} disabled={busy || !selected.browser.available || Boolean(selectedForeign)} onClick={() => selectedEngagedTask ? followWorker() : setInteractionId(interactionId === selected.id ? undefined : selected.id)}><Icon name="cursor" size={14}/></button><button type="button" className="!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-control !px-2 !py-1.5 !text-whx-label !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40 after:content-[attr(aria-label)]" aria-label="Capturar imagem" title="Capturar imagem" disabled={busy || !selected.browser.available || Boolean(selectedForeign)} onClick={() => void capture()}><Icon name="camera" size={14}/></button></div>}
          <AgentRuntimeDetails agent={selected} projectPath={projectPath} projectName={projectLabel(selectedProject || selectedForeign || '')} foreignProject={selectedForeign} projectId={selectedProject} chat={selectedChat} task={selectedForeign ? undefined : selectedEngagedTask || selected.last_task} taskIsCurrent={!selectedForeign && Boolean(selectedEngagedTask)} stateLabel={statusLabel(selected, Boolean(selectedForeign))} onGoToChat={onGoToChat} onFocusProject={onFocusProject}/>
          {selected.role === 'worker' && selected.keep_flowing_active && (selected.task?.keep_flowing || selected.last_task?.keep_flowing) && !selected.keep_flowing && !runtime.policies.keep_flowing_global ? <p className="rounded-md border border-whx-info/25 bg-whx-info/5 p-3 text-whx-label leading-relaxed text-whx-info" role="status">Keep flowing temporário ativo apenas para esta tarefa; mantém-se durante esperas/reclaims da mesma tarefa e termina quando ela concluir.</p> : null}
          {selected.role === 'worker' && taskPickerOpen && selected.status === 'idle' && selected.loop_active !== false && !selected.task && !selected.keep_flowing_active && !selectedForeign ? <div className="grid gap-3 rounded-lg border border-whx-border-soft bg-whx-surface p-3 text-whx-label"><div className="grid gap-1 [&>small]:text-whx-caption [&>small]:leading-relaxed [&>small]:text-whx-faint"><strong>Atribuir tarefas a {selected.label}</strong><small>O Worker executa uma tarefa de cada vez. Keep flowing temporário mantém a tarefa durante as esperas e termina quando ela concluir.</small></div>{availableTasks.length ? <div className="grid max-h-64 gap-2 overflow-auto [&>label]:flex [&>label]:items-center [&>label]:gap-2 [&_span]:grid [&_small]:break-all [&_small]:text-whx-caption [&_small]:text-whx-faint">{availableTasks.map((task) => <label key={task.task_id}><input type="checkbox" checked={selectedTaskIds.includes(task.task_id)} onChange={(event) => setSelectedTaskIds((current) => event.target.checked ? [...current, task.task_id] : current.filter((id) => id !== task.task_id))}/><span><b>{task.type}</b><small>{task.task_id}</small></span></label>)}</div> : <p>Não existem tarefas por executar neste projeto.</p>}<div className="flex flex-wrap items-center gap-2 [&>select]:!min-h-8 [&>select]:!max-w-full [&>select]:!border-whx-border [&>select]:!bg-whx-control [&>select]:!text-whx-label [&>select]:!text-whx-text"><select aria-label="Modo das tarefas atribuídas" value={taskAssignmentMode} disabled={busy} onChange={(event) => setTaskAssignmentMode(event.target.value === 'keep_flowing' ? 'keep_flowing' : 'standard')}><option value="standard">Modo atual do Worker</option><option value="keep_flowing">Keep flowing temporário</option></select><button type="button" className="!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-control !px-2 !py-1.5 !text-whx-label !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40 after:content-[attr(aria-label)]" aria-label={selectedTaskIds.length ? `Atribuir ${selectedTaskIds.length}` : 'Atribuir tarefas'} title={selectedTaskIds.length ? `Atribuir ${selectedTaskIds.length} tarefas` : 'Selecione tarefas para atribuir'} disabled={busy || !selectedTaskIds.length} onClick={() => void assignSelectedTasks()}><Icon name="check" size={14}/></button></div></div> : null}
          {selected.role !== 'worker' && <div className="flex flex-wrap gap-2 border-y border-whx-border-soft py-3 my-4"><button type="button" className="!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-control !px-2 !py-1.5 !text-whx-label !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40 after:content-[attr(aria-label)]" aria-label="Capturar imagem" title="Capturar imagem" disabled={busy || !selected.browser.available} onClick={() => void capture()}><Icon name="camera" size={14}/></button></div>}
          {interactionId === selected.id && selected.role === 'worker' && <div className="agent-runtime-interaction"><div className="agent-runtime-interaction-heading"><strong>Interação ao vivo</strong><span>{selected.task ? 'O Worker continua a executar a tarefa; ações manuais afetam a mesma instância.' : 'Está a interagir diretamente com esta instância.'}</span></div><div ref={interactionHostRef} className="agent-runtime-interaction-host relative" aria-label={`Navegador interativo de ${selected.label}`}><WorkerMirror agentId={selected.id} label={`Espelho interativo de ${selected.label}`} /></div></div>}
          {snapshot?.agentId === selected.id && <figure className="m-0 grid gap-2 [&>img]:max-w-full [&>img]:rounded-lg [&>figcaption]:text-whx-caption [&>figcaption]:text-whx-faint"><img src={snapshot.dataUrl} alt={`Captura do navegador de ${selected.label}`}/><figcaption>Capturado às {new Date(snapshot.capturedAt).toLocaleTimeString()}</figcaption></figure>}
        </div>}
      </div>
      </div>}
    </>}
  </section>
}
