import { useEffect, useRef, type MutableRefObject } from 'react'
import type { TerminalRunRequest } from '../../../types'
import { api } from '../../../lib/transport/http/api'
import { splitTerminalInput } from './interactiveTerminalSupport'

/** One marked shell history entry, even when the runtime command contains multiline scripts. */
export function internalTerminalInput(command: string) {
  const encoded = btoa(Array.from(new TextEncoder().encode(command), (byte) => String.fromCharCode(byte)).join(''))
  return ` : WHARNEX_INTERNAL; eval "$(printf %s '${encoded}' | base64 -d)"\r`
}
/** Programmatic run requests never use the human keyboard input path/history identity. */
export function useInternalTerminalInput(request: TerminalRunRequest | undefined, sessionId: string, connected: boolean,
  terminal: MutableRefObject<string>, error: MutableRefObject<(message: string) => void>) {
  const delivered = useRef(0)
  useEffect(() => {
    if (!request || !connected || !terminal.current || delivered.current === request.id) return
    delivered.current = request.id
    const id = terminal.current
    void (async () => {
      for (const chunk of splitTerminalInput(internalTerminalInput(request.command))) await api.terminalInput(sessionId, id, chunk)
    })().catch((failure) => error.current(failure instanceof Error ? failure.message : 'Falha ao iniciar a operação no terminal.'))
  }, [request, sessionId, connected, terminal, error])
}
