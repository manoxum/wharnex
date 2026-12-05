import { formatMessage, translate as uiText } from '../../../lib/workspace/localization'
import { useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PanelActionsTarget, ManagedHeaderActions } from './chrome'
import { Icon, type IconName } from '../chrome/Icon'

export function PanelHeader({ title, description, actions, translateTitle = true, translateDescription = true, managed = true }: { title: string; description?: ReactNode; translateTitle?: boolean; translateDescription?: boolean; icon?: IconName; actions?: ReactNode; managed?: boolean }) {
  const inheritedTarget = useContext(PanelActionsTarget)
  const target = managed ? inheritedTarget : null
  const heading = translateTitle ? uiText(title) : title
  const detail = translateDescription && typeof description === 'string' ? uiText(description) : description
  const controls = actions && <ManagedHeaderActions.Provider value={Boolean(target)}><div className="flex min-w-0 items-center gap-1" role="group" aria-label={formatMessage('Ações de {path}', { path: heading })}>{actions}</div></ManagedHeaderActions.Provider>
  return <>
    <header className={`whx-panel-heading ${target || !actions ? 'sr-only' : 'flex min-h-9 shrink-0 items-center justify-end border-b border-whx-border-soft bg-whx-surface px-3 py-1'}`}>
      <h2 className="sr-only">{heading}</h2>{detail && <p className="sr-only">{detail}</p>}{!target && controls}
    </header>
    {target && controls && createPortal(controls, target)}
  </>
}

export function EmptyState({ title, description, icon = 'workspace', action, compact = false }: { title: string; description?: string; icon?: IconName; action?: ReactNode; compact?: boolean }) {
  return <div data-empty-state className={`flex min-w-0 flex-col items-center text-center ${compact ? 'gap-1.5 px-3 py-3' : 'gap-3 px-6 py-10'}`}>
    <span className={`grid shrink-0 place-items-center rounded-lg border border-whx-border-soft ${compact ? 'size-7' : 'mb-1 size-12'} bg-whx-surface text-whx-faint`} aria-hidden="true"><Icon name={icon} size={compact ? 16 : 21}/></span>
    <strong className="max-w-sm text-whx-title font-semibold text-whx-text">{title}</strong>
    {description && <p className="!m-0 max-w-[32ch] !text-whx-label !leading-relaxed !text-whx-faint">{description}</p>}
    {action && <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div>}
  </div>
}

const statusTone = {
  neutral: 'bg-whx-muted text-whx-soft',
  success: 'bg-[color-mix(in_srgb,var(--theme-success)_12%,transparent)] text-whx-success',
  running: 'bg-[color-mix(in_srgb,var(--theme-running)_12%,transparent)] text-whx-running',
  warning: 'bg-[color-mix(in_srgb,var(--theme-warning)_12%,transparent)] text-whx-warning',
  danger: 'bg-[color-mix(in_srgb,var(--theme-danger)_12%,transparent)] text-whx-danger',
  info: 'bg-[color-mix(in_srgb,var(--theme-tab-active)_12%,transparent)] text-[color:var(--theme-tab-active)]',
}
export function StatusBadge({ children, tone = 'neutral', icon }: { children: ReactNode; tone?: keyof typeof statusTone; icon?: IconName }) {
  return <span className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-whx-caption font-medium leading-none ${statusTone[tone]}`}>{icon && <Icon name={icon} size={13}/>}<span>{children}</span></span>
}
