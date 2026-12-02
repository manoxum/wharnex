import { useId, type ReactNode } from 'react'
import { Icon } from '../../../../presentation/chrome/Icon'
import { IconButton } from '../../../../presentation/workbench/controls'

type Content = ReactNode | ((action: ReactNode) => ReactNode)
export function PanelFrame({ kind, open, width, onToggle, children }: {
  kind: 'chat' | 'terminal'; open: boolean; width: string; onToggle: () => void; children: Content
}) {
  const id = useId()
  const label = kind === 'chat' ? 'Chat' : 'Terminal'
  const subject = kind === 'chat' ? 'chat' : 'terminal'
  const icon = kind === 'chat' ? 'send' : 'terminal'
  const action = <IconButton label={`${open ? 'Recolher' : 'Expandir'} painel do ${subject}`} icon={open ? 'collapse' : icon}
    aria-controls={id} aria-expanded={open} onClick={onToggle} className="!size-6 !min-h-6"/>
  return <section aria-label={`Painel do ${subject}`} data-composer-pane={kind} data-expanded={open}
    className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-whx-surface shadow-[0_4px_16px_rgb(0_0_0/0.16)] ring-1 ring-inset ring-whx-border-soft/50" style={{ flex: width }}>
    {(kind === 'chat' || !open) && <header className={`flex h-6 shrink-0 items-center ${open ? 'gap-2 px-2' : 'justify-center'}`}>
      {open && <><Icon name={icon} size={13}/><span className="min-w-0 flex-1 truncate text-whx-caption text-whx-soft">{label}</span></>}
      {action}
    </header>}
    <div id={id} hidden={!open} className={open ? 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden [&_.chat-panel]:!h-full [&_.chat-panel]:!min-h-0 [&_.chat-panel]:!border-0 [&_.chat-panel]:!bg-transparent [&_.composer]:!m-0 [&_.composer]:!h-full [&_.composer]:!min-h-0 [&_.composer]:!max-h-full [&_.composer]:!rounded-none [&_.composer]:!border-0 [&_.composer]:!shadow-none [&_.composer]:!bg-transparent [&_.terminal-workspace]:!border-0 [&_.terminal-workspace]:!rounded-none' : 'hidden'}>
      {typeof children === 'function' ? children(action) : children}
    </div>
  </section>
}
