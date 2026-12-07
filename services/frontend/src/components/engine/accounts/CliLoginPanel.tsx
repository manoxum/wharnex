import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { useEffect, useRef } from 'react'
import { api } from '../../../lib/transport/http/api'
import { InteractiveTerminal } from '../../terminal/workspace/InteractiveTerminal'
import { CLI_ENGINES, cliLoginCommand, type CliEngine } from '../../../lib/engine'
import type { Session, TerminalRunRequest } from '../../../types'

/** Runs the provider's own login flow for one account in a short-lived host terminal. */
export function CliLoginPanel({ session, engine, accountId, label, loggedIn, onDone }: { session: Session; engine: CliEngine; accountId: string; label: string; loggedIn: boolean; onDone: () => void }) {
  const terminalId = useRef('')
  const run: TerminalRunRequest = { id: 1, command: cliLoginCommand(engine, accountId), cwd: '.' }
  // The terminal is not kept: leaving the panel ends it.
  useEffect(() => () => { if (terminalId.current) void api.closeTerminal(session.id, terminalId.current).catch(() => undefined) }, [session.id])
  return <div className="grid gap-2 rounded-xl border border-solid border-whx-border-soft bg-whx-muted/40 p-2" role="group" aria-label={`Login ${label}`}>
    <div className="flex items-center gap-2 px-1 text-whx-caption text-whx-faint">
      <span className="min-w-0 flex-1">{loggedIn ? uiText('Sessão iniciada. Já pode fechar este terminal.') : formatMessage('Conclua o login da {engine} ({name}) na página do fornecedor que se abre.', { engine: CLI_ENGINES[engine].label, name: label })}</span>
      <button type="button" onClick={onDone} className="!h-7 !cursor-pointer !rounded-full !border !border-solid !border-whx-border-soft !bg-transparent px-3 text-whx-caption !text-whx-soft ![box-shadow:none]">{uiText(loggedIn ? 'Concluir' : 'Fechar')}</button>
    </div>
    <div className="overflow-hidden rounded-lg"><InteractiveTerminal session={session} height={190} visible onError={() => undefined} runRequest={run} onTerminalIDChange={(id) => { terminalId.current = id }}/></div>
  </div>
}
