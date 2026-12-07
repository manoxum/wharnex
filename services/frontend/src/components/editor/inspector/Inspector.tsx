import { SimplifiedResourceContext } from '../../presentation/workbench/resources/resourceContext'
import { resourceAppearance } from '../../presentation/workbench/resources/resourceAppearance'
import { isCliEngine, resolveEngine } from '../../../lib/engine'
import { PlanView } from './plan'
export { PlanView } from './plan'
import { InspectorTabs } from './InspectorTabs'
import { useEffect, useMemo, useState } from 'react'
import type { AppConfig, ChatGPTActivity, HarnessEvent, Session } from '../../../types'
import { StatusPill } from '../../presentation/chrome/StatusPill'
import { riskLabel } from '../../../lib/execution/recovery/risk'
import { api } from '../../../lib/transport/http/api'
import { isDesktop } from '../../../lib/desktop/bridge/desktop'
import { BrowserEngineFallback, InspectorChatEngines } from './engine'
import { DirectChatGPTPane } from '../../chatgpt/surface/DirectChatGPTPane'
import { ConflictResolverModal } from './ConflictResolverModal'
import type { WorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import { sessionHostResolutionBlocked } from '../../../lib/attention/center/attentionCenter'
import { sessionCanExecutePlan, sessionNeedsExecutionConsent } from '../../../lib/execution/recovery/executionRecovery'
import { SignalCore } from '../../presentation/chrome/SignalCore'
import { ChatArtifactLibrary } from '../../artifacts/explorer/BundleExplorer'
import { PlanHistorySurface } from '../../execution/history/PlanHistorySurface'
import { useExecutionHistory } from '../../execution/history/useExecutionHistory'
import { ExecutionHistorySurface } from '../../execution/history/ExecutionHistorySurface'
import { filterExecutionAuditEvents } from '../../../lib/execution/history/executionAudit'
import { mergeAuditEvents } from '../../../lib/project/context/projectActivity'

export type InspectorTab = 'files' | 'plan' | 'terminal' | 'chatgpt' | 'direct-chatgpt'
export { TerminalView } from '../../execution/history/ExecutionHistorySurface'

export function Inspector({ config, session, events, manualPrompt, busy, chat, chats, chatgptSuspended = false, activeTab, onTabChange, embedded = false, onChatGPTURL, onChatGPTActivity, onTransportFailure, onCancelPendingRequest, onResendPendingRequest, onExecute, onApproveDebug, onAdjustExecutionPlan, onRejectExecutionPlan, onRejectPendingChanges, onControlExecutionPlan, onPrepareExecutionPlanReversal, onManualPlan, onPlanFile, onBundleFile, onSession, onResolveConflictWithGPT, onChatPatch }: {
  onChatPatch?: (patch: Partial<WorkspaceChat>) => void
  config?: AppConfig
  session: Session
  events: HarnessEvent[]
  manualPrompt: string
  busy: boolean
  chat?: WorkspaceChat
  chats?: WorkspaceChat[]
  chatgptSuspended?: boolean
  activeTab?: InspectorTab
  onTabChange?: (tab: InspectorTab) => void
  embedded?: boolean
  onChatGPTURL: (url: string) => boolean
  onChatGPTActivity?: (activity: ChatGPTActivity) => void
	 onTransportFailure?: (requestId: string, reason: string) => void
  onCancelPendingRequest?: (requestId: string) => Promise<void>
  onResendPendingRequest?: (requestId: string) => Promise<void>
  onContextSent?: (sha256: string, conversationUrl?: string) => void
  onExecute: (approved: boolean, sudoPassword?: string) => Promise<void>
  onApproveDebug?: () => Promise<void>
  onAdjustExecutionPlan?: () => void
  onRetryDependencyNetwork?: () => Promise<void>
  onRetryHostDependencyRepair?: () => Promise<void>
  onRejectExecutionPlan?: () => Promise<void>
  onRejectPendingChanges?: () => Promise<void>
  onControlExecutionPlan?: (action: 'pause' | 'resume' | 'suspend') => Promise<void>
  onPrepareExecutionPlanReversal?: () => Promise<void>
  onManualPlan: (json: string) => Promise<void>
  onPlanFile: (json: string, requestId: string) => Promise<string>
  onBundleFile: (contentBase64: string, requestId: string, filename: string) => Promise<string>
  onSession: (session: Session) => void
  onResolveConflictWithGPT?: (session: Session) => Promise<void>
}) {
  const [tab, setTab] = useState<InspectorTab>(config?.planner === 'manual' ? 'chatgpt' : 'plan')
  const selectedTab = activeTab ?? tab
  const simplifiedResource = resolveEngine(chat || {}, session.chat_transport_mode) === 'whx' && ['files', 'plan', 'terminal'].includes(selectedTab)
  const selectTab = (next: InspectorTab) => { if (activeTab === undefined) setTab(next); onTabChange?.(next) }
  const [manualJSON, setManualJSON] = useState('')
  const [conflictResolverOpen, setConflictResolverOpen] = useState(false)
  const [conflictGuidance, setConflictGuidance] = useState('')
  const { events: durableHistory, loading: historyLoading, error: historyError } = useExecutionHistory(session, selectedTab)
  useEffect(() => { setManualJSON('') }, [chat?.id])
  const auditEvents = useMemo(() => mergeAuditEvents(durableHistory, events), [durableHistory, events])
  const terminalEvents = useMemo(() => filterExecutionAuditEvents(auditEvents), [auditEvents])
  const canExecute = sessionCanExecutePlan(session)
  const needsApproval = sessionNeedsExecutionConsent(session)
  const direct = session.execution_mode !== 'protected'
  const pendingCount = session.pending_host_changes?.length || 0
  const canReject = Boolean(!direct && pendingCount && (!sessionHostResolutionBlocked(session) || session.integration_conflict))
  const desktop = isDesktop()
  const cliEngine = isCliEngine(chat?.engine)

  async function copy(text: string) { await navigator.clipboard.writeText(text) }
  async function importPlanFile(json: string, requestId: string) {
    const message = await onPlanFile(json, requestId)
    selectTab('plan')
    return message
  }
  return (
    <section className={`inspector-panel ${embedded ? 'embedded' : ''}`}>
      {!embedded && <header className="panel-header inspector-header">
        <div className="brand-lockup small"><SignalCore size="compact" decorative /><div><strong>Agent Inspector</strong><span>{config?.planner || 'planner'} · {config?.sandbox || 'sandbox'}{desktop ? ' · desktop' : ''}</span></div></div>
        <div className="header-actions">
          {session.policy && <StatusPill tone={session.policy.allowed ? (session.policy.risk === 'high' ? 'warning' : 'accent') : 'danger'}>{riskLabel(session.policy.risk)}</StatusPill>}
          {direct && <StatusPill tone="warning">{session.execution_mode === 'full' ? 'Full' : 'Unprotected'}</StatusPill>}
          {session.automation_mode === 'auto' && <StatusPill tone="success">Auto</StatusPill>}
          {session.automation_mode === 'auto_approve' && <StatusPill tone="warning">Auto + Aprovar</StatusPill>}
          {session.chat_transport_mode === 'manual' && <StatusPill tone="warning">Manual · Engine</StatusPill>}
        </div>
      </header>}

      {!embedded && <InspectorTabs value={selectedTab} onChange={selectTab} executions={terminalEvents.length}/>}

      <SimplifiedResourceContext.Provider value={simplifiedResource}><div data-whx-resource={simplifiedResource ? selectedTab : undefined} className={`inspector-content ${simplifiedResource ? resourceAppearance : ''} ${(selectedTab === 'chatgpt' || selectedTab === 'direct-chatgpt') && (desktop || cliEngine) ? 'desktop-content' : ''} ${selectedTab === 'files' ? 'files-content' : ''} ${selectedTab === 'chatgpt' && !desktop ? '!bg-whx-bg !p-0' : ''}`}>
        {selectedTab === 'files' && <ChatArtifactLibrary sessionId={session.id} artifacts={session.artifacts} requestLineages={session.request_lineages}/>}
        {selectedTab === 'plan' && <PlanHistorySurface session={session} chat={chat} events={auditEvents} loading={historyLoading} error={historyError} renderHistoricalPlan={(historySession) => <PlanView session={historySession} readOnly/>} currentPlan={<PlanView session={session} busy={busy} canExecute={canExecute} needsApproval={needsApproval} canRejectPending={canReject} onExecute={onExecute} onApproveDebug={onApproveDebug} onAdjustExecutionPlan={onAdjustExecutionPlan} onRejectExecutionPlan={onRejectExecutionPlan} onRejectPendingChanges={onRejectPendingChanges} onControlExecutionPlan={onControlExecutionPlan} onPrepareExecutionPlanReversal={onPrepareExecutionPlanReversal} conflictGuidance={conflictGuidance} onConflictGuidance={setConflictGuidance} onResolveManually={() => setConflictResolverOpen(true)} onResolveWithGPT={() => void (async () => { const updated = await api.delegateConflictToGPT(session.id, [], conflictGuidance); onSession(updated); await onResolveConflictWithGPT?.(updated) })()} />}/>}
        {selectedTab === 'terminal' && <ExecutionHistorySurface session={session} events={auditEvents} loading={historyLoading} error={historyError}/>}
        {selectedTab === 'chatgpt' && !desktop && !cliEngine && <BrowserEngineFallback config={config} session={session} manualPrompt={manualPrompt} manualJSON={manualJSON} setManualJSON={setManualJSON} busy={busy} copy={copy} onManualPlan={onManualPlan} />}
        {<InspectorChatEngines
          allowEmbeddedBrowser={desktop}
          visible={selectedTab === 'chatgpt'}
          globallySuspended={chatgptSuspended}
          chat={chat}
          chats={chats}
          busy={busy}
          session={session}
          manualPrompt={manualPrompt}
          onChatGPTURL={onChatGPTURL}
          onChatGPTActivity={onChatGPTActivity}
          onTransportFailure={onTransportFailure}
          onCancelPendingRequest={onCancelPendingRequest}
          onResendPendingRequest={onResendPendingRequest}
          onPlanFile={importPlanFile}
          onBundleFile={onBundleFile}
          onChatPatch={onChatPatch}
        />}
        {selectedTab === 'direct-chatgpt' && (desktop ? <DirectChatGPTPane projectPath={session.project_path} suspended={chatgptSuspended || selectedTab !== 'direct-chatgpt'}/> : <div className="provider-card warning-card">O ChatGPT livre incorporado requer Wharnex Desktop.</div>)}
      </div></SimplifiedResourceContext.Provider>
      {conflictResolverOpen && session.integration_conflict && <ConflictResolverModal session={session} busy={busy} onClose={() => setConflictResolverOpen(false)} onSession={onSession} onDelegateToGPT={async (updated) => { await onResolveConflictWithGPT?.(updated) }} />}
    </section>
  )
}
