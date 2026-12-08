import { translate as uiText } from '../../../../lib/workspace/localization'
import type { ReactNode } from 'react'
import type { ConnectionStatus } from '../InteractiveTerminal'
import { statusLabel } from '../terminalWorkspaceHelpers'
import { ControlPopover } from '../../../presentation/workbench'
import { Icon } from '../../../presentation/chrome/Icon'

export function TerminalSurfaceActions({ status, busy, panelAction, height, onAdd, onReconnect, onHeight, onSplit, onDetach }: {
  status?: ConnectionStatus; busy?: boolean; panelAction?: ReactNode; height: number; onAdd: () => void; onReconnect: () => void
  onHeight: (height: number) => void; onSplit?: (direction: 'vertical' | 'horizontal') => void; onDetach?: () => void
}) {
  return <div className="flex min-w-0 shrink-0 items-center gap-1 px-2">
    {panelAction}
    {status && <span className={`mr-2 flex items-center gap-2 text-whx-caption ${status === 'connected' ? 'text-whx-success' : status === 'error' ? 'text-whx-danger' : 'text-whx-faint'}`} title={`Estado: ${statusLabel(status)}`}><i className={`size-1.5 rounded-full bg-current ${status === 'connected' && busy ? 'terminal-status-busy' : ''}`}/>{uiText(statusLabel(status))}</span>}
    {onSplit && <ControlPopover label="Split terminal" icon="layers" density="compact">{close => <div className="grid gap-1 p-1 [&>button]:flex [&>button]:min-h-9 [&>button]:items-center [&>button]:gap-2 [&>button]:rounded-md [&>button]:border-0 [&>button]:bg-transparent [&>button]:px-3 [&>button:hover]:bg-whx-hover"><button type="button" onClick={() => { onSplit('vertical'); close() }}><Icon name="arrow-right" size={16}/>Split right</button><button type="button" onClick={() => { onSplit('horizontal'); close() }}><Icon name="arrow-down" size={16}/>Split below</button></div>}</ControlPopover>}
    <button type="button" aria-label="Nova instância de terminal" title="New terminal" onClick={onAdd} className="!inline-flex !h-7 !shrink-0 !items-center !gap-1.5 !rounded-md !border !border-whx-border !bg-whx-surface !px-2 !text-whx-caption !font-medium !text-whx-soft hover:!bg-whx-hover focus-visible:!outline-whx-focus"><Icon name="plus" size={15}/><span className="hidden sm:inline">New terminal</span></button>
    <ControlPopover label="Mais ações do terminal" icon="more-horizontal" density="compact">{close => <div role="menu" aria-label="Ações adicionais do terminal" className="grid gap-1 [&>button]:flex [&>button]:min-h-9 [&>button]:items-center [&>button]:gap-3 [&>button]:rounded-md [&>button]:border-0 [&>button]:bg-transparent [&>button]:px-2 [&>button]:text-left [&>button:hover]:bg-whx-hover">
      <button type="button" role="menuitem" onClick={() => { onReconnect(); close() }}><Icon name="refresh" size={16}/>{uiText('Reconectar')}</button>
      <button type="button" role="menuitem" onClick={() => { onHeight(height < 320 ? 390 : 245); close() }}><Icon name="collapse" size={16}/>{uiText(height < 320 ? 'Expandir painel' : 'Reduzir painel')}</button>
      {onDetach && <button type="button" role="menuitem" onClick={() => { onDetach(); close() }}><Icon name="external" size={16}/>{uiText('Abrir em janela')}</button>}
    </div>}</ControlPopover>
  </div>
}
