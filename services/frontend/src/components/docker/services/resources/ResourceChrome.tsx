import { translate as uiText } from '../../../../lib/workspace/localization'
import { ResourceValue } from './ResourceValue'
import type { ReactNode } from 'react'
import { Icon } from '../../../presentation/chrome/Icon'
import type { DockerSectionIcon } from './resourceModel'
import { Button } from '../../../presentation/workbench'

export function DockerSection({ label, icon, count, open, onToggle, children }: { label: string; icon: DockerSectionIcon; count: number; open: boolean; onToggle: () => void; children: ReactNode }) {
  return <section className="border-b border-whx-border-soft"><button type="button" className="!grid !min-h-8 !w-full !grid-cols-[12px_16px_minmax(0,1fr)_auto] !items-center !gap-2 !rounded-none !border-0 !bg-transparent !px-3 !py-1.5 !text-left !text-whx-label !text-whx-soft hover:!bg-whx-hover focus-visible:!outline-whx-focus [&>strong]:truncate [&>span]:rounded-md [&>span]:bg-whx-muted [&>span]:px-1.5 [&>span]:font-mono [&>span]:text-whx-caption [&>span]:text-whx-faint [&[aria-expanded=true]>svg:first-child]:rotate-90" aria-expanded={open} onClick={onToggle}><Icon name="chevron-right" size={10}/><Icon name={icon} size={13}/><strong>{label}</strong><span>{count}</span></button>{open ? <div className="pb-2">{children}</div> : null}</section>
}

export function DockerResourceRow({ icon, title, subtitle, active, selectLabel, onSelect, usage, action }: { icon: DockerSectionIcon; title: string; subtitle: string; active: boolean; selectLabel: string; onSelect: () => void; usage: ReactNode; action?: ReactNode }) {
  return <div className={`flex min-w-0 items-center border-b border-whx-border-soft pr-2 ${active ? 'bg-whx-selection shadow-[inset_2px_0_var(--theme-tab-active)]' : 'hover:bg-whx-hover'}`}>
    <button type="button" className="!flex !min-w-0 !flex-1 !items-center !gap-2 !border-0 !bg-transparent !px-3 !py-1.5 !text-left !text-whx-soft focus-visible:!outline-whx-focus" onClick={onSelect} aria-label={selectLabel} aria-pressed={active}>
      <Icon name={icon} size={13}/><span className="grid min-w-0 flex-1 gap-1 [&>strong]:truncate [&>strong]:text-whx-label [&>strong]:font-medium [&>small]:truncate [&>small]:font-mono [&>small]:text-whx-caption [&>small]:text-whx-faint"><strong>{title}</strong><small title={subtitle}>{subtitle}</small></span>{usage}
    </button>
    {action}
  </div>
}

export function DockerDetailHeading({ icon, title, subtitle, badge, onClose }: {
  icon: DockerSectionIcon; title: string; subtitle: string; badge: ReactNode; onClose?: () => void
}) {
  return <div className="flex min-w-0 shrink-0 flex-wrap items-start justify-between gap-2 border-b border-whx-border-soft bg-whx-surface px-3 py-2">
    <div className="flex min-w-0 flex-1 items-start gap-2 [&>div]:grid [&>div]:min-w-0 [&>div]:gap-1 [&_strong]:break-words [&_strong]:text-whx-label [&_strong]:font-semibold [&_strong]:leading-snug [&_strong]:text-whx-text [&_small]:truncate [&_small]:font-mono [&_small]:text-whx-caption [&_small]:text-whx-faint">
      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-whx-side text-whx-info"><Icon name={icon} size={15}/></span>
      <div><strong>{title}</strong><small title={subtitle}>{subtitle}</small></div>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      {badge}
      {onClose && <Button icon="close" tone="quiet" className="!min-h-7 !py-1 [&>svg]:shrink-0"
        aria-label={uiText('Fechar detalhes')} title={uiText('Fechar detalhes')} onClick={onClose}>
        {uiText('Fechar')}
      </Button>}
    </div>
  </div>
}

export function DockerUsageBadge({ inUse, count = 0 }: { inUse: boolean; count?: number }) {
  return <span className={`shrink-0 rounded-md border border-whx-border-soft px-2 py-1 text-whx-caption ${inUse ? 'text-whx-running' : 'text-whx-faint'}`}>{inUse ? `${uiText('Em uso')}${count > 0 ? ` · ${count}` : ''}` : uiText('Livre')}</span>
}

export function DockerEmpty({ text }: { text: string }) { return <div className="px-3 py-3 text-whx-label leading-relaxed text-whx-faint">{text}</div> }

export function DockerFact({ label, value }: { label: string; value: string }) {
  return <div className="grid min-w-0 grid-cols-[minmax(80px,28%)_minmax(0,1fr)] items-start gap-3 py-1.5 last:border-b-0"><span className="text-whx-caption text-whx-faint">{uiText(label)}</span><ResourceValue label={label} value={value}/></div>
}
