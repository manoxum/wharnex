import { useInternalTerminalInput } from '../runtime/internalInput'
import { useTerminalHumanControls, type TerminalHumanHandle } from '../interaction'
import { useEffect, useRef, useState, type Ref } from 'react'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { api, APIError } from '../../../lib/transport/http/api'
import { openLiveEventStream, type LiveEventStream } from '../../../lib/transport/http/liveEventStream'
import type { Session, TerminalFrame, TerminalRunRequest } from '../../../types'
import { subscribeUIPreferences, workspaceTerminalFontSize } from '../../../lib/workspace/preferences/uiPreferences'

import { activeTerminalTheme } from '../runtime/interactiveTerminalSupport'
import { createTerminalInputQueue } from '../runtime/terminalInputQueue'
import { rejectReplacedTerminal } from '../runtime/terminalAttachment'
import { createTerminalHistory } from '../runtime/terminalHistory'
import { handleExpiredTerminal, isTerminalDaemonUnavailable, isTerminalTransportExit } from '../runtime/terminalExpiration'
import { terminalClipboardShortcut } from '../runtime/terminalClipboard'
import { refreshVisibleTerminal, canFocusConnectedTerminal } from '../runtime/terminalVisibility'
import { terminalLinkHandler } from '../runtime/terminalLinks'

export type ConnectionStatus = 'connecting' | 'connected' | 'closed' | 'error'

/** Quiet period after the last output before the terminal is considered idle again. */
const TERMINAL_BUSY_QUIET_MS = 1500

export function InteractiveTerminal({ enabled = true, controlRef, session, height, onError, visible = true, runRequest, reconnectNonce = 0, onStatusChange, cwd = '.', initialHistory = '', initialViewportY = 0, onSnapshot, terminalID: persistedTerminalID = '', onTerminalIDChange, onOutput, onBusyChange }: { onBusyChange?: (busy: boolean) => void; enabled?: boolean; controlRef?: Ref<TerminalHumanHandle>; onOutput?: (data: string) => void; session: Session; height: number; onError: (message: string) => void; visible?: boolean; runRequest?: TerminalRunRequest; reconnectNonce?: number; onStatusChange?: (status: ConnectionStatus) => void; cwd?: string; initialHistory?: string; initialViewportY?: number; onSnapshot?: (snapshot: { cwd: string; history: string; viewportY: number }) => void; terminalID?: string; onTerminalIDChange?: (terminalID: string) => void }) {
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const statusRef = useRef<ConnectionStatus>('connecting')
  const visibleRef = useRef(visible)
  visibleRef.current = visible
  const terminalRootRef = useRef<HTMLDivElement>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const terminalIDRef = useRef('')
  const terminalRef = useRef<XTerm | null>(null)
  useTerminalHumanControls(controlRef, terminalRef, statusRef, visibleRef)
  const onErrorRef = useRef(onError)
  const onStatusChangeRef = useRef(onStatusChange)
  const onBusyChangeRef = useRef(onBusyChange)
  onBusyChangeRef.current = onBusyChange
  const onOutputRef = useRef(onOutput)
  onOutputRef.current = onOutput
  const onSnapshotRef = useRef(onSnapshot)
  const onTerminalIDChangeRef = useRef(onTerminalIDChange)
  onErrorRef.current = onError
  onStatusChangeRef.current = onStatusChange
  onSnapshotRef.current = onSnapshot
  onTerminalIDChangeRef.current = onTerminalIDChange

  useEffect(() => {
    const root = terminalRootRef.current
    if (!root || !enabled) return
    let active = true
    let source: LiveEventStream | undefined
    let terminalID = persistedTerminalID || terminalIDRef.current || ''
    let reconnectTimer = 0
    let connectInFlight = false
    let resizeTimer = 0
    const rememberedCwd = cwd || '.'
    const terminal = new XTerm({
      cursorBlink: true, scrollback: 10_000, allowProposedApi: false,
      fontFamily: "ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
      fontSize: workspaceTerminalFontSize(), lineHeight: 1.35, theme: activeTerminalTheme(),
      linkHandler: terminalLinkHandler(),
    })
    const fit = new FitAddon()
    terminal.loadAddon(fit); terminal.open(root); fitRef.current = fit; terminalRef.current = terminal
    const history = createTerminalHistory(String(initialHistory || ''), rememberedCwd, () => terminal.buffer.active.viewportY, (snapshot) => onSnapshotRef.current?.(snapshot))
    if (history.initial) {
      terminal.write(history.initial, () => {
        try { terminal.scrollToLine(Math.max(0, initialViewportY)) } catch { /* xterm may still be sizing */ }
      })
    }
    const scrollDisposable = terminal.onScroll(history.schedule)

    const setConnectionStatus = (next: ConnectionStatus) => {
      statusRef.current = next
      setStatus(next)
      onStatusChangeRef.current?.(next)
    }
    const reportError = (error: unknown) => {
      if (!active) return
      const message = messageOf(error)
      setConnectionStatus('error'); terminal.writeln(`\r\n\x1b[38;2;227;106;96m${message}\x1b[0m`); onErrorRef.current(message)
    }
    const input = createTerminalInputQueue((chunk) => api.terminalInput(session.id, terminalID, chunk), () => scheduleReconnect(100))
    // Output that keeps arriving after the user stopped typing means a process is running. Echo of
    // keystrokes is ignored, and the indicator clears once the output goes quiet.
    let lastInputAt = 0
    let busy = false
    let busyTimer: number | undefined
    const setBusy = (next: boolean) => { if (busy !== next) { busy = next; onBusyChangeRef.current?.(next) } }
    const noteOutput = () => {
      if (Date.now() - lastInputAt < 250) return
      setBusy(true)
      window.clearTimeout(busyTimer)
      busyTimer = window.setTimeout(() => setBusy(false), TERMINAL_BUSY_QUIET_MS)
    }
    const inputDisposable = terminal.onData((data) => { lastInputAt = Date.now(); input.push(data) })
    const clipboardShortcut = terminalClipboardShortcut(terminal, reportError, () => active)
    root.addEventListener('keydown', clipboardShortcut, true)
    const resizeDisposable = terminal.onResize(({ cols, rows }) => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        if (terminalID) void api.resizeTerminal(session.id, terminalID, cols, rows).catch(reportError)
      }, 80)
    })
    const fitTerminal = () => refreshVisibleTerminal(root, terminal, fit)
    const frame = window.requestAnimationFrame(fitTerminal)
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(fitTerminal)
    observer?.observe(root)

    const scheduleReconnect = (delay = 250) => {
      if (!active || statusRef.current === 'closed' || reconnectTimer) return
      input.setReady(false)
      setConnectionStatus('connecting')
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = 0
        void connect()
      }, delay)
    }
    async function connect() {
      if (!active || connectInFlight) return
      connectInFlight = true
      input.setReady(false)
      setConnectionStatus('connecting')
      source?.close()
      source = undefined
      try {
        const descriptor = await api.openTerminal(session.id, { terminal_id: terminalID || undefined, cwd: rememberedCwd, network: false, cols: terminal.cols || 80, rows: terminal.rows || 24 }, 'host', true)
        if (!active) return
        const replaced = await rejectReplacedTerminal(descriptor, terminalID, (id) => api.closeTerminal(session.id, id))
        if (!active) return
        if (replaced) {
          setConnectionStatus('closed')
          onTerminalIDChangeRef.current?.('')
          return
        }
        terminalID = descriptor.terminal_id; terminalIDRef.current = terminalID; onTerminalIDChangeRef.current?.(terminalID)
        input.setReady(true)
        void api.resizeTerminal(session.id, terminalID, terminal.cols || 80, terminal.rows || 24).catch(() => scheduleReconnect(100))
        source = openLiveEventStream(api.terminalEventsURL(session.id, terminalID))
        source.onmessage = (event) => {
          if (!active) return
          try {
            const terminalFrame = JSON.parse(event.data) as TerminalFrame
            if (terminalFrame.type === 'ready') { setConnectionStatus('connected'); if (visibleRef.current && canFocusConnectedTerminal()) terminal.focus() }
            else if (terminalFrame.type === 'output' && terminalFrame.data) { history.append(terminalFrame.data); terminal.write(terminalFrame.data); noteOutput(); onOutputRef.current?.(terminalFrame.data) }
            else if (terminalFrame.type === 'exit') {
              if (isTerminalTransportExit(terminalFrame)) { source?.close(); scheduleReconnect(250); return }
              setConnectionStatus('closed')
              if (terminalFrame.message) { const line = `\r\n\x1b[38;2;214;165;107m${terminalFrame.message}\x1b[0m`; history.append(line); terminal.writeln(line) }
              source?.close()
            } else if (terminalFrame.type === 'error') reportError(terminalFrame.message || 'Erro no terminal')
          } catch { /* ignore malformed transport frames */ }
        }
        source.onerror = () => {
          if (!active || statusRef.current === 'closed') return
          source?.close()
          source = undefined
          scheduleReconnect()
        }
      } catch (error) {
        if (active) {
          // An unavailable sidecar may still own the PTY; retry its identity until it answers.
          if (isTerminalDaemonUnavailable(error)) { scheduleReconnect(500); return }
          if (terminalID && handleExpiredTerminal(error, () => { terminalID = ''; terminalIDRef.current = '' })) {
            setConnectionStatus('closed')
            onTerminalIDChangeRef.current?.('')
            return
          }
          const message = messageOf(error)
          onErrorRef.current(message)
          scheduleReconnect(500)
        }
      } finally {
        connectInFlight = false
      }
    }
    void connect()

    return () => {
      active = false
      input.dispose()
      history.flush()
      window.cancelAnimationFrame(frame); window.clearTimeout(reconnectTimer); window.clearTimeout(resizeTimer)
      observer?.disconnect(); source?.close(); root.removeEventListener('keydown', clipboardShortcut, true); window.clearTimeout(busyTimer); setBusy(false); inputDisposable.dispose(); resizeDisposable.dispose(); scrollDisposable.dispose(); terminalRef.current = null; terminal.dispose()
      fitRef.current = null
      if (terminalRef.current === terminal) terminalRef.current = null
    }
  // `cwd` and restored history are initial conditions for a new PTY. They do not
  // reconnect a live shell merely because its remembered metadata changed.
  }, [session.id, reconnectNonce, enabled])

  useEffect(() => subscribeUIPreferences((preferences) => {
    if (!terminalRef.current) return
    const theme = activeTerminalTheme()
    terminalRef.current.options.theme = theme
    if (terminalRootRef.current) terminalRootRef.current.style.background = theme.background
    terminalRef.current.options.fontSize = workspaceTerminalFontSize(preferences)
    refreshVisibleTerminal(terminalRootRef.current, terminalRef.current, fitRef.current)
  }), [])

  useEffect(() => { if (visible) refreshVisibleTerminal(terminalRootRef.current, terminalRef.current, fitRef.current) }, [height, visible])

  useInternalTerminalInput(runRequest, session.id, enabled && status === 'connected', terminalIDRef, onErrorRef)

  return <section className="ide-terminal" style={{ height }}>
    <div ref={terminalRootRef} className="terminal-xterm" style={{ background: activeTerminalTheme().background }} aria-label="Terminal interactivo"
      onPointerDown={() => { if (visible) terminalRef.current?.focus() }} />
  </section>
}

function messageOf(error: unknown) {
  if (error instanceof APIError || error instanceof Error) return error.message
  return 'Erro inesperado no terminal'
}
