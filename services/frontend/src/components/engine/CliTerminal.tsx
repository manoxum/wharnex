import { CliWorkCompletion } from './work'
import { useCliWorkObserver } from '../../lib/engine/work'
import { NativeSessionPicker, resolveNativeResume, useNativeSessionMetadata, type NativeSessionMetadata } from './session'
import { QuestionToolbar, useQuestionInteraction } from './interaction'
import { useTerminalActivity } from './activity'
import { useEffect, useRef, useState } from 'react'
import { activeTerminalTheme } from '../terminal/runtime/interactiveTerminalSupport'
import { InteractiveTerminal, type ConnectionStatus } from '../terminal/workspace/InteractiveTerminal'
import { CLI_ENGINES, cliLaunchCommand, detectUsageLimit, loadCliSettings, type CliEngine, type CliPermissionLevel, type CliUpdateStep, type UsageLimit } from '../../lib/engine'
import type { Session, TerminalRunRequest } from '../../types'

type Props = {
  chatId: string; title?: string; session: Session; engine: CliEngine; visible?: boolean; permission?: CliPermissionLevel; accountId?: string; model?: string; effort?: string
  sessionId?: string; sessionStarted?: boolean; resumeRequired?: boolean; updateRequest?: number; recoverRequest?: number
  handoff?: string; onHandoffConsumed?: () => void
  /** The CLI stopped because the account's usage allowance ran out. */
  onUsageLimit?: (limit: UsageLimit) => void
  onNativeSession?: (metadata: NativeSessionMetadata) => void
  terminalId?: string; onTerminalId: (id: string) => void; onError: (message: string) => void
}

/**
 * The CLI runs in this chat's durable Host PTY (adr/ADR-0100) and fills the space it is given.
 * A reconnect never relaunches it; an expired or exited terminal is recovered by resuming the
 * CLI's own session in a new PTY, automatically when the daemon lost it and on demand otherwise.
 */
export function CliTerminal({ chatId, title, session, engine, visible = true, permission = 'full', accountId = 'default', model, effort, sessionId, sessionStarted = false, resumeRequired = false, updateRequest, recoverRequest, handoff, onHandoffConsumed, terminalId = '', onTerminalId, onUsageLimit, onNativeSession, onError }: Props) {
  const [generation, setGeneration] = useState(0)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const reconnecting = useRef(Boolean(terminalId && sessionStarted))
  const onSessionHint = useNativeSessionMetadata({ chatId, engine, accountId, projectPath: session.project_path, sessionId, pinned: resumeRequired, discoverActive: reconnecting.current && status === 'connected', onMetadata: onNativeSession })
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
  const run = async (resume: boolean, forceUpdate = false, selectedId?: string) => {
    const owner = ++launchOwner.current
    setRecoveryError('')
    try {
      const nativeId = resume ? await resolveNativeResume({ engine, accountId, projectPath: session.project_path, sessionId: selectedId || sessionId, title, pinned: Boolean(selectedId) || resumeRequired }) : sessionId
      if (owner !== launchOwner.current) return
      if (resume && nativeId) onNativeSession?.({ session_id: nativeId, title: '' })
      const update: CliUpdateStep = forceUpdate ? 'now' : loadCliSettings(engine).updateMode === 'auto' ? 'throttled' : 'none'
      setLaunch({ id: owner, command: cliLaunchCommand(engine, permission, accountId, { sessionId: nativeId, resume, resumeRequired, update, model, effort, trackWork: true, initialPrompt: resume ? undefined : handoff }), cwd: '.' })
    } catch (error) {
      if (owner === launchOwner.current) { setRecoveryError(error instanceof Error ? error.message : 'Falha ao recuperar a sessão CLI.'); setStatus('error') }
    }
  }

  // A PTY that already existed keeps its running CLI; only a brand-new shell is launched.
  useEffect(() => { if (!terminalId) { void run(sessionStarted); if (handoff && !sessionStarted) onHandoffConsumed?.() } }, [])
  useEffect(() => {
    const element = frame.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => { if (element.clientHeight > 0) setHeight(Math.max(160, element.clientHeight)) })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const recover = (forceUpdate = false) => {
    onTerminalId('')
    setStatus('connecting')
    setGeneration((current) => current + 1)
    void run(true, forceUpdate)
  }
  useEffect(() => {
    if (updateRequest === undefined || updateRequest === seenUpdate.current) return
    seenUpdate.current = updateRequest
    recover(true)
  }, [updateRequest])
  useEffect(() => {
    if (recoverRequest === undefined || recoverRequest === seenRecover.current) return
    seenRecover.current = recoverRequest
    recover()
  }, [recoverRequest])
  const reported = (id: string) => { if (id) onTerminalId(id); else recover() }

  // The composer is docked below the terminal (cli-surface.css), so the shell needs no reserved space.
  return <section ref={questions.root} className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden" style={{ background: activeTerminalTheme().background }} aria-label={`${CLI_ENGINES[engine].label} CLI`} data-engine={engine}>
    <div ref={frame} className="min-h-0 flex-1 overflow-hidden [&_.ide-terminal]:!h-full [&_.ide-terminal]:!max-h-none [&_.ide-terminal]:!min-h-0">
      <InteractiveTerminal controlRef={questions.terminal} key={generation} session={session} height={height} visible={visible} onError={onError} runRequest={launch}
        onOutput={watchOutput} onStatusChange={(next) => { if (next === 'connected') connectedAt.current = Date.now(); if (next === 'closed') activity.closed(); setStatus(next) }} terminalID={generation === 0 ? terminalId : ''} onTerminalIDChange={reported}/>
    </div>
    <QuestionToolbar engine={engine} connected={status === 'connected'} {...questions}/>
    <CliWorkCompletion scope={{ chatId, engine, accountId }} sessionId={session.id}/>
    {(status === 'closed' || recoveryError) && <div role="status" className="flex flex-none flex-wrap items-center gap-3 border-t border-whx-border-soft bg-whx-surface px-3 py-2 text-whx-label text-whx-soft">
      <span className="min-w-0 flex-1">{recoveryError || `A sessão da ${CLI_ENGINES[engine].label} terminou. Pode retomá-la de onde ficou.`}</span>
      {recoveryError && engine === 'codex' && <NativeSessionPicker engine={engine} accountId={accountId} projectPath={session.project_path} onSelect={(selected) => { void run(true, false, selected.session_id) }}/>}
      <button type="button" className="h-7 shrink-0 cursor-pointer rounded-md border border-whx-border-soft px-3 font-medium text-whx-text" onClick={() => recover()}>Retomar sessão</button>
    </div>}
  </section>
}
