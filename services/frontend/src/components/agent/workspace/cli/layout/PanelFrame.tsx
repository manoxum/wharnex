import { useId, type ReactNode } from 'react'
import { Icon } from '../../../../presentation/chrome/Icon'
import { Button, IconButton } from '../../../../presentation/workbench/controls'

type Content = ReactNode | ((action: ReactNode) => ReactNode)
export function PanelFrame({ kind, open, width, onToggle, children, labelled = false, plain = false }: {
  kind: 'chat' | 'terminal'; open: boolean; width: string; onToggle: () => void; children: Content; labelled?: boolean; plain?: boolean
}) {
  const id = useId()
  const label = kind === 'chat' ? 'Chat' : 'Terminal'
  const subject = kind === 'chat' ? 'chat' : 'terminal'
  const icon = kind === 'chat' ? 'send' : 'terminal'
  const actionLabel = `${open ? 'Recolher' : 'Expandir'} painel do ${subject}`
  const action = !open && labelled ? <Button icon={icon} aria-label={actionLabel} title={actionLabel}
    aria-controls={id} aria-expanded={false} onClick={onToggle} className="[&]:!h-7 [&]:!min-h-7 !rounded-lg !px-2.5 !py-0">{label}</Button> : <IconButton label={actionLabel} icon={open ? 'collapse' : icon}
    aria-controls={id} aria-expanded={open} onClick={onToggle} className={open ? '[&]:!size-6 [&]:!min-h-6' : '[&]:!size-7 [&]:!min-h-7 !rounded-lg !border-whx-border-soft !bg-whx-surface hover:!bg-whx-hover'}/>
  return <section aria-label={`Painel do ${subject}`} data-composer-pane={kind} data-expanded={open}
    className={`flex min-h-0 min-w-0 flex-col ${plain ? 'overflow-hidden border-0 bg-transparent' : open ? 'overflow-hidden rounded-xl bg-whx-surface border border-whx-border-soft shadow-none' : 'self-start bg-transparent'}`} style={{ flex: width }}>
    {!plain && (kind === 'chat' || !open) && <header className={`flex shrink-0 items-center ${open ? 'h-6 gap-2 px-2' : 'h-7 justify-center'}`}>
      {open && <><Icon name={icon} size={13}/><span className="min-w-0 flex-1 truncate text-whx-caption text-whx-soft">{label}</span></>}
      {action}
    </header>}
    <div id={id} hidden={!open} className={open ? 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden [&_.chat-panel]:!h-full [&_.chat-panel]:!min-h-0 [&_.chat-panel]:!border-0 [&_.chat-panel]:!bg-transparent [&_.composer]:!m-0 [&_.composer]:!h-full [&_.composer]:!min-h-0 [&_.composer]:!max-h-full [&_.composer]:!rounded-none [&_.composer]:!border-0 [&_.composer]:!shadow-none [&_.composer]:!bg-transparent [&_.terminal-workspace]:!border-0 [&_.terminal-workspace]:!rounded-none' : 'hidden'}>
      {typeof children === 'function' ? children(action) : children}
    </div>
  </section>
}
