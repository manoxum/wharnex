import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import type { HarnessEvent, Session } from '../../../../types'
import type { WorkspaceChat } from '../../../../lib/chat/history/workspaceMemory'
import { TabBar, TabButton } from '../../../presentation/tabs'
import { Icon } from '../../../presentation/chrome/Icon'
import { ContentSkeleton } from '../../../presentation/chrome/Skeleton'
import { IconButton } from '../../../presentation/workbench'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { useOperationalTab, type OperationalTab } from './useOperationalTab'
import { registerStatusOutlet } from './statusOutlet'
import { useUtilityPanel } from './useUtilityPanel'
import { publishUtilityState, subscribeUtilitySelection } from './utilityNavigation'
import { useCodeProblems } from './diagnostics'

const Problems = lazy(() => import('./diagnostics/ProblemsPane').then(m => ({ default: m.ProblemsPane })))
const Output = lazy(() => import('./OperationalOutput').then(m => ({ default: m.OperationalOutput })))
const TOOLS: { id: OperationalTab; label: string }[] = [{ id: 'terminal', label: 'Terminal' }, { id: 'problems', label: 'Problemas' }, { id: 'output', label: 'Saída de execução' }]

export function OperationalWorkbench({ session, chats, activeChatId, events, visible, height, onHeight, onOpen, onClose, runRequestId, terminalActivation, terminal }: {
  session: Session; chats: WorkspaceChat[]; activeChatId: string; events: HarnessEvent[]
  visible: boolean; height: number; onHeight: (height: number) => void; onOpen: () => void; onClose: () => void
  runRequestId?: number; terminalActivation?: number; terminal: (active: boolean) => ReactNode
}) {
  const { tab, select, visited } = useOperationalTab(session.project_path, runRequestId, terminalActivation)
  const [executionProblemCount, setExecutionProblemCount] = useState<number | null>(null)
  const codeProblems = useCodeProblems(session.project_path)
  const problemCount = executionProblemCount === null ? (codeProblems.length || null) : executionProblemCount + codeProblems.length
  useEffect(() => setExecutionProblemCount(null), [session.id])
  const panel = useUtilityPanel({ projectPath: session.project_path, visible, tab, problemCount, height, onHeight, onOpen, onClose })
  useEffect(() => subscribeUtilitySelection(next => { select(next); panel.expand() }), [select, panel.expand])
  useEffect(() => { publishUtilityState({ tool: tab, visible: panel.expanded, problems: problemCount || 0 }) }, [tab, panel.expanded, problemCount])
  useEffect(() => {
    const empty = (event: Event) => {
      if ((event as CustomEvent<string>).detail === session.project_path) panel.collapse()
    }
    window.addEventListener('wharnex:terminal-workspace-empty', empty)
    return () => window.removeEventListener('wharnex:terminal-workspace-empty', empty)
  }, [session.project_path, panel.collapse])
  const choose = (next: OperationalTab) => {
    if (next === tab && panel.expanded) panel.collapse()
    else { select(next); panel.expand() }
  }
  return <section ref={panel.root} aria-label="Ferramentas operacionais" data-expanded={panel.expanded} className="workbench-operational-panel relative flex min-h-0 min-w-0 shrink-0 flex-col-reverse overflow-hidden bg-whx-surface" style={{ height: panel.expanded ? panel.panelHeight : 30 }}>
    {panel.expanded && <div role="separator" tabIndex={0} aria-orientation="horizontal" aria-label="Ajustar altura do painel inferior" aria-valuemin={panel.minimum} aria-valuemax={panel.maximum} aria-valuenow={Math.round(panel.panelHeight)}
      className="absolute inset-x-0 top-0 z-10 h-1 cursor-ns-resize touch-none bg-transparent focus-visible:outline-1 focus-visible:outline-whx-border-soft"
      onPointerDown={panel.beginResize} onDoubleClick={() => panel.resize(275)} onKeyDown={event => {
        if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
        event.preventDefault(); panel.resize(event.key === 'Home' ? panel.minimum : event.key === 'End' ? panel.maximum : panel.panelHeight + (event.key === 'ArrowUp' ? 16 : -16))
      }}/>}
    <div className="flex h-[30px] min-h-[30px] shrink-0 items-center gap-1 border-t border-whx-border-soft bg-whx-surface px-2">
      <button type="button" aria-label={panel.expanded ? 'Recolher ferramentas operacionais' : 'Expandir ferramentas operacionais'} aria-expanded={panel.expanded} onClick={panel.expanded ? panel.collapse : panel.expand} className="!grid !size-6 !min-h-6 !shrink-0 !place-items-center !rounded !border-0 !bg-transparent !p-0 !text-whx-soft hover:!bg-whx-hover focus-visible:!outline-whx-focus"><span className={panel.expanded ? 'rotate-90' : '-rotate-90'}><Icon name="chevron" size={12}/></span></button>
      <TabBar label={uiText('Ferramentas operacionais')} className="!h-6 !min-h-6 !flex-1 !border-0 !bg-transparent !p-0 [&_[data-tab-icon]]:!hidden [&_[data-tab-label]]:!static [&_[data-tab-label]]:!visible">
        {TOOLS.map(tool => <TabButton key={tool.id} id={`operational-${tool.id}-tab`} label={uiText(tool.label)} icon={<></>} aria-label={`${uiText(tool.label)}${tool.id === 'problems' && problemCount !== null ? ` ${problemCount}` : ''}`} aria-controls={`operational-${tool.id}-pane`} selected={tab === tool.id} onClick={() => choose(tool.id)}
          className={`!h-6 !min-h-6 !shrink-0 !grow-0 !rounded-lg !border-0 !border-r !border-solid !border-whx-border-soft !bg-transparent !px-3 !py-0 !text-whx-caption !font-medium after:!hidden hover:!bg-whx-hover focus-visible:!outline-whx-focus ${tab === tool.id ? '!text-whx-text' : '!text-whx-faint'}`}
          badge={tool.id === 'problems' && problemCount !== null ? <span className={`rounded px-1 font-mono text-[10px] ${problemCount ? 'bg-whx-danger/10 text-whx-danger' : 'text-whx-faint'}`}>{problemCount}</span> : undefined}/>) }
      </TabBar>
      <div ref={registerStatusOutlet} data-workbench-status-outlet className="ml-auto flex min-w-0 flex-[1_1_auto] items-center justify-end"/>
      {panel.expanded && <IconButton label={panel.maximized ? 'Restaurar painel inferior' : 'Ampliar painel inferior'} icon={panel.maximized ? 'collapse' : 'monitor'} className="!size-6 !min-h-6" aria-pressed={panel.maximized} onClick={panel.toggleMaximize}/>}
    </div>
    <div id="operational-terminal-pane" role="tabpanel" aria-labelledby="operational-terminal-tab" className={`min-h-0 flex-1 flex-col [&>.terminal-workspace]:!min-h-0 ${panel.expanded && tab === 'terminal' ? 'flex' : 'hidden'}`}>{terminal(panel.expanded && tab === 'terminal')}</div>
    {visited.has('problems') && <div id="operational-problems-pane" role="tabpanel" aria-labelledby="operational-problems-tab" className={`min-h-0 flex-1 flex-col overflow-auto ${panel.expanded && tab === 'problems' ? 'flex' : 'hidden'}`}><Suspense fallback={<ContentSkeleton label="A abrir painel" rows={3}/>}><Problems chats={chats} currentSession={session} activeChatId={activeChatId} onClose={panel.collapse} onSummary={setExecutionProblemCount} codeProblems={codeProblems} executionCount={executionProblemCount}/></Suspense></div>}
    {visited.has('output') && <div id="operational-output-pane" role="tabpanel" aria-labelledby="operational-output-tab" className={`min-h-0 flex-1 overflow-auto ${panel.expanded && tab === 'output' ? 'block' : 'hidden'}`}><Suspense fallback={<ContentSkeleton label="A abrir painel" rows={3}/>}><Output session={session} events={events} active={panel.expanded && tab === 'output'}/></Suspense></div>}
  </section>
}
