import type { KeyboardEventHandler, ReactNode } from 'react'
import { InternalWindow } from '../../workspace/window/InternalWindow'
import { useInternalWindowHeaderControls } from '../../workspace/window/chrome/headerControls'
import { Icon, type IconName } from '../chrome/Icon'
function ContentWindowHeader({ title, subtitle, icon, actions }: { title: string; subtitle?: string; icon: IconName; actions?: ReactNode }) {
  const controls = useInternalWindowHeaderControls()
  return <header className="!flex !min-h-14 !shrink-0 !items-center !gap-3 !border-b !border-whx-border-soft !bg-whx-surface !px-4 !py-2"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-whx-primary/10 text-whx-primary"><Icon name={icon} size={17}/></span><div className="min-w-0 flex-1"><h2 className="!m-0 truncate !text-whx-body !font-semibold !text-whx-text">{title}</h2>{subtitle && <p className="!m-0 !mt-0.5 truncate !text-whx-caption !text-whx-faint">{subtitle}</p>}</div>{actions}{controls}</header>
}
export function ContentWindow({ title, label = title, subtitle, icon = 'file', notice, children, onClose, closeLabel, headerActions, bodyClassName = '', wide = false, onKeyDown }: { title: string; label?: string; subtitle?: string; icon?: IconName; notice?: ReactNode; children: ReactNode; onClose: () => void; closeLabel?: string; headerActions?: ReactNode; bodyClassName?: string; wide?: boolean; onKeyDown?: KeyboardEventHandler<HTMLElement> }) {
  return <InternalWindow title={title} onClose={onClose} closeLabel={closeLabel} maximizable controlsInHeader>
    <section onKeyDown={onKeyDown} role="dialog" aria-label={label} aria-modal="false" className={`reference-dialog flex h-[min(680px,85dvh)] max-h-[calc(100dvh-24px)] min-w-0 flex-col overflow-hidden rounded-2xl border border-whx-border bg-whx-surface text-whx-text shadow-[0_24px_80px_var(--theme-shadow)] ${wide ? 'w-[min(1040px,calc(100vw-24px))]' : 'w-[min(880px,calc(100vw-24px))]'}`}>
      <ContentWindowHeader title={title} subtitle={subtitle} icon={icon} actions={headerActions}/>
      {notice && <div className="shrink-0 overflow-auto border-b border-whx-border-soft bg-whx-bg px-4 py-2 font-mono text-whx-caption text-whx-soft">{notice}</div>}
      <div className={`min-h-0 flex-1 overflow-auto bg-whx-bg p-3 text-whx-label text-whx-text ${bodyClassName}`}>{children}</div>
    </section>
  </InternalWindow>
}
