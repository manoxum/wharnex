import { CliWorkCompletion } from './work'
import { useCliWorkObserver } from '../../lib/engine/work'
import { NativeSessionPicker, resolveNativeConnection, useNativeSessionMetadata, type NativeSessionMetadata } from './session'
import { QuestionToolbar, useQuestionInteraction } from './interaction'
import { CliTerminalHeader } from './chrome'
import { useTerminalActivity } from './activity'
import { useEffect, useRef, useState } from 'react'
import { activeTerminalTheme } from '../terminal/runtime/interactiveTerminalSupport'
import { InteractiveTerminal, type ConnectionStatus } from '../terminal/workspace/InteractiveTerminal'
import { CLI_ENGINES, cliLaunchCommand, detectUsageLimit, loadCliSettings, type CliEngine, type CliPermissionLevel, type CliUpdateStep, type UsageLimit } from '../../lib/engine'
import type { Session, TerminalRunRequest } from '../../types'

type Props = {
  chatId: string; title?: string; session: Session; engine: CliEngine; visible?: boolean; permission?: CliPermissionLevel; accountId?: string; model?: string; effort?: string; subagentModel?: string; subagentEffort?: string
  sessionId?: string; sessionStarted?: boolean; resumeRequired?: boolean; updateRequest?: number; recoverRequest?: number; restartRequest?: number
  handoff?: string; onHandoffConsumed?: () => void
  /** The CLI stopped because the account's usage allowance ran out. */
  onUsageLimit?: (limit: UsageLimit) => void
  onNativeSession?: (metadata: NativeSessionMetadata) => void
  /** A Claude session id reserved for a chat that had none; not yet a resumable conversation. */
  onReserveSession?: (sessionId: string) => void
  terminalId?: string; onTerminalId: (id: string) => void; onError: (message: string) => void
}

/** Errors rejected across the Desktop bridge are cloned and fail `instanceof Error`, so the message is read structurally. */
const failureMessage = (error: unknown, fallback: string) => {
  const message = typeof error === 'string' ? error : error && typeof error === 'object' && 'message' in error ? String((error as { message: unknown }).message) : ''
  return message.replace(/^Error invoking remote method '[^']*': (?:Error: )?/, '').trim() || fallback
}

/**
 * The CLI runs in this chat's durable Host PTY (adr/ADR-0100) and fills the space it is given.
 * A reconnect never relaunches it; an expired or exited terminal is recovered by resuming the
 * CLI's own session in a new PTY, automatically when the daemon lost it and on demand otherwise.
 */
export function CliTerminal({ chatId, title, session, engine, visible = true, permission = 'full', accountId = 'default', model, effort, subagentModel, subagentEffort, sessionId, sessionStarted = false, resumeRequired = false, updateRequest, recoverRequest, restartRequest, handoff, onHandoffConsumed, terminalId = '', onTerminalId, onUsageLimit, onNativeSession, onReserveSession, onError }: Props) {
  const [generation, setGeneration] = useState(0)
  const [preparing, setPreparing] = useState(sessionStarted && !terminalId)
  const [attachedId, setAttachedId] = useState(terminalId)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const onSessionHint = useNativeSessionMetadata({ chatId, engine, accountId, projectPath: session.project_path, sessionId, pinned: resumeRequired, discoverActive: false, onMetadata: onNativeSession })
  const activity = useTerminalActivity(chatId, engine, generation, onSessionHint)
  const work = useCliWorkObserver({ chatId, engine, accountId }, sessionId)
  useEffect(() => { activity.native(work.state, work.source === 'operator' ? new Date(work.boundary).toISOString() : work.native?.at || '', work.source === 'operator' || work.native?.live === true) }, [activity, work])
  const [launch, setLaunch] = useState<TerminalRunRequest | undefined>()
  const questions = useQuestionInteraction(chatId, engine, visible, status === 'connected')
  const [height, setHeight] = useState(320)
  const frame = useRef<HTMLDivElement>(null)
  // Output is scanned for the CLI's usage-limit notice. The first seconds after a (re)connect replay history, so they are ignored.
  const tail = useRef('')
  const connectedAt = useRef(0)
  const limitHandler = useRef(onUsageLimit)
  limitHandler.current = onUsageLimit
  const watchOutput = (data: string) => {
    activity.output(data)
    if (!connectedAt.current || Date.now() - connectedAt.current < 2500 || !limitHandler.current) return
    tail.current = (tail.current + data).slice(-4000)
    const found = detectUsageLimit(tail.current)
    if (found) { tail.current = ''; limitHandler.current(found) }
  }
  const seenUpdate = useRef(updateRequest)
  const seenRecover = useRef(recoverRequest)
  // Automatic mode updates at most once a day on launch; an explicit request updates right away.
  const launchOwner = useRef(0)
  useEffect(() => () => { launchOwner.current++ }, [])
  const [recoveryError, setRecoveryError] = useState('')
  const run = async (resume: boolean, forceUpdate = false, selectedId?: string, attachOnly = false, recoverOwner = false) => {
    const owner = ++launchOwner.current
    setRecoveryError('')
    if (!attachOnly) setPreparing(true)
    try {
      const connection = resume ? await resolveNativeConnection({ chatId, engine, accountId, projectPath: session.project_path, sessionId: selectedId || sessionId, title, pinned: Boolean(selectedId) || resumeRequired, ...(recoverOwner && !(attachOnly && window.wharnessDesktop?.platform === 'win32') ? { recoverOwner: true as const } : {}) }) : { session_id: sessionId }
      // A Claude chat without a reserved id would never be found by the usage and cache meters, so one is reserved before launching.
      let nativeId = connection.session_id
      if (engine === 'claude' && !nativeId && !attachOnly) { nativeId = crypto.randomUUID(); onReserveSession?.(nativeId) }
      if (owner !== launchOwner.current) return
      const resumeConversation = resume && !('fresh' in connection && connection.fresh)
      if (resumeConversation && nativeId) onNativeSession?.({ session_id: nativeId, title: '' })
      if ('terminal_id' in connection && connection.terminal_id) {
        setLaunch(undefined)
        setAttachedId(connection.terminal_id)
        onTerminalId(connection.terminal_id)
        if (connection.terminal_id !== terminalId) setGeneration((current) => current + 1)
        setPreparing(false)
        return
      }
      if (attachOnly) { setPreparing(false); return }
      setAttachedId('')
      const update: CliUpdateStep = forceUpdate ? 'now' : loadCliSettings(engine).updateMode === 'auto' ? 'throttled' : 'none'
      setLaunch({ id: owner, command: cliLaunchCommand(engine, permission, accountId, { sessionId: nativeId, resume: resumeConversation, resumeRequired: resumeConversation && resumeRequired, update, model, effort, subagentModel, subagentEffort, trackWork: true, initialPrompt: resume ? undefined : handoff }), cwd: '.' })
      setPreparing(false)
    } catch (error) {
      if (owner === launchOwner.current && attachOnly) { onError(failureMessage(error, 'Não foi possível verificar o terminal original.')); return }
      if (owner === launchOwner.current) { setRecoveryError(failureMessage(error, 'Falha ao recuperar a sessão CLI.')); setStatus('error') }
    }
  }

  // A PTY that already existed keeps its running CLI; only a brand-new shell is launched.
  useEffect(() => {
    // A remembered PTY can still be alive. Settings/update requests use their intentional restart path.
    const restarting = !terminalId && restartRequest !== undefined && restartRequest === recoverRequest
    if (sessionStarted) void run(true, false, undefined, Boolean(terminalId), !restarting)
    else if (!terminalId) {
      void run(false)
      if (handoff) onHandoffConsumed?.() }
  }, [])
  useEffect(() => {
    const element = frame.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => { if (element.clientHeight > 0) setHeight(Math.max(160, element.clientHeight)) })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const recover = (intent: 'resume' | 'settings' | 'update' = 'resume') => {
    setAttachedId('')
    setLaunch(undefined)
    onTerminalId('')
    setStatus('connecting')
    setGeneration((current) => current + 1)
    void run(intent !== 'settings' || sessionStarted || resumeRequired, intent === 'update', undefined, false, intent === 'resume')
  }
  useEffect(() => {
    if (updateRequest === undefined || updateRequest === seenUpdate.current) return
    seenUpdate.current = updateRequest
    recover('update')
  }, [updateRequest])
  useEffect(() => {
    if (recoverRequest === undefined || recoverRequest === seenRecover.current) return
    seenRecover.current = recoverRequest
    recover(restartRequest === recoverRequest ? 'settings' : 'resume')
  }, [recoverRequest])
  const reported = (id: string) => { if (id) onTerminalId(id); else recover() }

  // The CLI layout docks the composer below this terminal without covering its output.
  return <section ref={questions.root} className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden" style={{ background: activeTerminalTheme().background }} aria-label={`${CLI_ENGINES[engine].label} CLI`} data-engine={engine}>
    <CliTerminalHeader engine={engine} permission={permission} status={status} actions={<CliWorkCompletion scope={{ chatId, engine, accountId }} sessionId={session.id}/>}/>
    <div ref={frame} className="min-h-0 flex-1 overflow-hidden [&_.ide-terminal]:!h-full [&_.ide-terminal]:!max-h-none [&_.ide-terminal]:!min-h-0">
      <InteractiveTerminal enabled={!preparing} controlRef={questions.terminal} key={generation} session={session} height={height} visible={visible} onError={onError} runRequest={launch}
        onOutput={watchOutput} onStatusChange={(next) => { if (next === 'connected') connectedAt.current = Date.now(); if (next === 'closed') activity.closed(); setStatus(next) }} terminalID={attachedId} onTerminalIDChange={reported}/>
    </div>
    <QuestionToolbar engine={engine} connected={status === 'connected'} {...questions}/>
    {(status === 'closed' || recoveryError) && <div role="status" className="flex flex-none flex-wrap items-center gap-3 border-t border-whx-border-soft bg-whx-surface px-3 py-2 text-whx-label text-whx-soft">
      <span className="min-w-0 flex-1">{recoveryError || `A sessão da ${CLI_ENGINES[engine].label} terminou. Pode retomá-la de onde ficou.`}</span>
      {recoveryError && engine === 'codex' && <NativeSessionPicker engine={engine} accountId={accountId} projectPath={session.project_path} onSelect={(selected) => { void run(true, false, selected.session_id, false, true) }}/>}
      <button type="button" className="h-7 shrink-0 cursor-pointer rounded-md border border-whx-border-soft px-3 font-medium text-whx-text" onClick={() => recover()}>Retomar sessão</button>
    </div>}
  </section>
}
