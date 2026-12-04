import { useEffect, useRef, type MutableRefObject } from 'react'
import type { TerminalRunRequest } from '../../../types'
import { api } from '../../../lib/transport/http/api'
import { splitTerminalInput } from './interactiveTerminalSupport'

/**
 * A terminal still in canonical mode (a new shell sourcing its rc file before line editing starts) keeps at most
 * 4096 bytes of one input line: the excess is dropped but the final Enter still arrives, so the shell receives a
 * truncated command with an open quote and waits at its continuation prompt. A frame above this bound is therefore
 * sent as a quoted here-document of short base64 lines, which every input mode delivers whole.
 */
export const SINGLE_LINE_INTERNAL_INPUT_BYTES = 2048
const HEREDOC_LINE = 76
const HEREDOC_END = 'WHARNEX_INTERNAL_END'

/** One marked shell history entry, even when the runtime command contains multiline scripts. */
export function internalTerminalInput(command: string) {
  const encoded = btoa(Array.from(new TextEncoder().encode(command), (byte) => String.fromCharCode(byte)).join(''))
  const single = ` : WHARNEX_INTERNAL; eval "$(printf %s '${encoded}' | base64 -d)"\r`
  if (single.length <= SINGLE_LINE_INTERNAL_INPUT_BYTES) return single
  const lines = encoded.match(new RegExp(`.{1,${HEREDOC_LINE}}`, 'g')) ?? []
  return [` : WHARNEX_INTERNAL; eval "$(base64 -d <<'${HEREDOC_END}'`, ...lines, HEREDOC_END, ')"'].join('\r') + '\r'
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
