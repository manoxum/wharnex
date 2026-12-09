import { translate as uiText } from '../../../lib/workspace/localization'
import type { ReactNode } from 'react'
import { Icon, type IconName } from '../chrome/Icon'
import { Input, IconButton } from '../workbench'

export function ToolIntro({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return <div data-tool-intro className="flex shrink-0 flex-wrap items-start justify-between gap-2 border-b border-whx-border-soft bg-whx-surface px-3 py-2">
    <div className="min-w-0 flex-1 basis-40">
      {eyebrow && <span className="sr-only">{eyebrow}</span>}
      <h3 className="sr-only">{uiText(title)}</h3>
      {description && <p className="!mb-0 !mt-0 max-w-[65ch] !text-whx-caption !leading-relaxed !text-whx-faint">{description}</p>}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
  </div>
}

export type ToolMetric = { label: string; value: ReactNode; icon?: IconName; tone?: 'neutral' | 'success' | 'danger' | 'running' | 'warning' }
const tones = { neutral: 'text-whx-text', success: 'text-whx-success', danger: 'text-whx-danger', running: 'text-whx-running', warning: 'text-whx-warning' }
export function ToolMetrics({ label, items, className = '', cards = false }: { label: string; items: ToolMetric[]; className?: string; cards?: boolean }) {
  const layout = cards
    ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,4.25rem),1fr))] gap-2'
    : 'flex-wrap gap-x-8 gap-y-3 border-b border-whx-border-soft bg-whx-surface px-4 py-3'
  return <dl aria-label={label} data-tool-metrics className={`m-0 ${cards ? 'grid' : 'flex'} shrink-0 ${layout} ${className}`}>
    {items.map((item) => <div key={item.label} className={`${cards ? 'grid gap-1' : 'flex items-center gap-3'} min-w-0 bg-whx-surface ${cards ? "rounded-lg border border-whx-border-soft px-2 py-2" : "py-1"}`}>
      <dt className="flex min-w-0 items-center gap-1.5 text-whx-label text-whx-faint">{item.icon && <Icon name={item.icon} size={13}/>}{item.label}</dt>
      <dd className={`m-0 truncate font-mono text-whx-body font-medium tabular-nums leading-none ${tones[item.tone || 'neutral']}`}>{item.value}</dd>
    </div>)}
  </dl>
}

export function ToolToolbar({ children, label }: { children: ReactNode; label?: string }) {
  return <div data-tool-toolbar role={label ? 'group' : undefined} aria-label={label} className="flex shrink-0 flex-wrap items-center gap-2 border-b border-whx-border-soft bg-whx-side px-3 py-2.5">{children}</div>
}

export function ToolSearch({ label, value, onChange, placeholder = label, clearLabel }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; clearLabel?: string }) {
  return <div className="relative grid min-w-0 flex-[1_1_160px]">
    <span className="pointer-events-none absolute flex items-center justify-center left-2.5 top-1/2 z-[1] -translate-y-1/2 text-whx-faint"><Icon name="search" size={14}/></span>
    <Input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} className="!w-full !appearance-none !pl-8 !pr-9 [&::-webkit-search-cancel-button]:appearance-none"/>
    {value && <IconButton icon="close" label={clearLabel || `Limpar ${label.toLocaleLowerCase()}`} onClick={() => onChange('')} className="!absolute !right-0.5 !top-1/2 !size-7 !min-h-7 !-translate-y-1/2"/>}
  </div>
}
