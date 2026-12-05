import { useEffect } from 'react'
import type { WorkspaceMode } from '../../../../../types'
import { announceHeaderPopover } from '../../../../../lib/desktop/bridge/headerPopover'
import { Button } from '../../../../presentation/workbench'
import { Icon } from '../../../../presentation/chrome/Icon'
import { HeaderActions } from '../frame/HeaderActions'
import { CommandLauncher } from '../../commands'
export function DesktopHeaderActions({ active, busy, mode, runtime, attention, onCommands, onMode, onAttention, onSettings, onTunnels, onNewWindow, onBrowse, onBrowseLink }: {
  active: boolean; busy: boolean; mode: WorkspaceMode; runtime?: { selfEvolution: boolean; instanceId: string }; attention?: { total: number; urgent: number; actionable: number }
  onCommands?: () => void; onMode: (mode: WorkspaceMode) => void; onAttention?: () => void; onSettings: () => void; onTunnels: () => void; onNewWindow: () => void; onBrowse?: () => void; onBrowseLink?: () => void
}) {
  useEffect(() => {
    if (!onCommands) return
    const shortcut = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'p') { event.preventDefault(); onCommands() } }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [onCommands])
  return <div className="flex min-w-0 items-center gap-3">
    {active && <CommandLauncher expanded onOpen={onCommands}/>}
    {runtime?.selfEvolution && <span role="img" aria-label="Auto-evolução ativa" className="inline-flex h-8 shrink-0 items-center gap-2 rounded-lg bg-whx-accent-soft/60 px-2.5 text-whx-caption text-whx-accent"><Icon name="refresh" size={13}/><span className="hidden min-[1400px]:inline">Self-evolution</span></span>}
    <HeaderActions attention={attention} onAttention={onAttention}>{close => <div className="grid min-w-56 gap-1">
      {active && <><Button tone="quiet" icon="settings-gear" disabled={busy} onClick={() => { close(); announceHeaderPopover('settings'); onSettings() }}>Project settings</Button><div className="grid grid-cols-2 gap-1 border-b border-whx-border-soft pb-2" role="group" aria-label="Modo do workspace">{(['editor', 'agent'] as const).map(value => <Button key={value} icon={value === 'editor' ? 'code' : 'agent'} aria-pressed={mode === value} onClick={() => { close(); announceHeaderPopover('workspace-action'); onMode(value) }}>{value === 'editor' ? 'Editor' : 'Agent'}</Button>)}</div></>}
      <Button tone="quiet" icon="network" onClick={() => { close(); onTunnels() }}>Active tunnels</Button>
      <Button tone="quiet" icon="folder" disabled={busy} onClick={() => { close(); onBrowse?.() }}>Open folder in new window</Button>
      <Button tone="quiet" icon="link" disabled={busy} onClick={() => { close(); onBrowseLink?.() }}>Link folder to this window</Button>
      <Button tone="quiet" icon="plus" onClick={() => { close(); onNewWindow() }}>New / clone project</Button>
    </div>}</HeaderActions>
  </div>
}
