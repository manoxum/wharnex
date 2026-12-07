import type { ReactNode } from 'react'
import type { CliEngine, CliPermissionLevel } from '../../../lib/engine'
import { CLI_ENGINES } from '../../../lib/engine'
import type { ConnectionStatus } from '../../terminal/workspace/InteractiveTerminal'
import { Icon } from '../../presentation/chrome/Icon'
import { translate as uiText } from '../../../lib/workspace/localization'

const permissions = { ask: 'Ask', plan: 'Plan', auto: 'Auto', full: 'Full' }
const states = { connecting: 'A ligar…', connected: 'Ligado', closed: 'Sessão encerrada', error: 'Erro de ligação' }
export function CliTerminalHeader({ engine, permission, status, actions }: { engine: CliEngine; permission: CliPermissionLevel; status: ConnectionStatus; actions?: ReactNode }) {
  return <header className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-whx-border bg-whx-surface px-4 py-2 text-whx-label">
    <div className="flex items-center gap-2 text-whx-text"><Icon name="terminal" size={17}/><strong className="font-semibold">{CLI_ENGINES[engine].label} CLI</strong><span className="text-whx-faint">· {uiText(permissions[permission])} · {uiText('Acesso ao host')}</span></div>
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">{actions}<span role="status" className={`inline-flex items-center gap-2 ${status === 'connected' ? 'text-whx-success' : status === 'error' ? 'text-whx-danger' : 'text-whx-faint'}`}><i aria-hidden="true" className="size-1.5 rounded-full bg-current"/>{uiText(states[status])}</span></div>
  </header>
}
