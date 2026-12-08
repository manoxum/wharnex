import { Children, type ReactNode } from 'react'
import type { GitOverview } from '../../../../../types'
import { translate as uiText } from '../../../../../lib/workspace/localization'
import { Icon } from '../../../../presentation/chrome/Icon'

export function GitStatusState({ label, title, description, success, branch, upstream, latest, children, actions }: {
  label: string; title: string; description: string; success: boolean; branch?: string; upstream?: string
  latest?: GitOverview['commits'][number]; children?: ReactNode; actions?: ReactNode
}) {
  return <section aria-label={uiText(label)} data-git-status-state className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-auto px-6 py-10">
    <div className="my-auto grid w-full max-w-[480px] min-w-0 gap-5">
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full ${success ? 'bg-whx-success/10 text-whx-success' : 'bg-whx-muted text-whx-faint'}`} aria-hidden="true"><Icon name={success ? 'check' : 'info'} size={19}/></span>
        <div className="grid min-w-0 gap-1.5"><h3 className="!m-0 !text-whx-body !font-semibold !leading-snug !text-whx-text">{uiText(title)}</h3><p className="!m-0 !text-whx-label !leading-relaxed !text-whx-faint">{uiText(description)}</p></div>
      </div>
      {(branch || latest || Children.toArray(children).length > 0) && <div className="grid min-w-0 gap-3 border-y border-whx-border-soft py-4 text-whx-caption">
        {branch && <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-whx-faint"><span className="inline-flex min-w-0 items-center gap-2 text-whx-soft"><Icon name="git" size={14}/><strong className="truncate font-mono font-medium" title={branch}>{branch}</strong></span>{upstream && <span className="min-w-0 truncate" title={upstream}>{upstream}</span>}</div>}
        {latest && <div className="grid min-w-0 gap-1"><span className="text-whx-faint">{uiText('Último commit')}</span><div className="flex min-w-0 items-baseline gap-3"><code className="shrink-0 text-whx-faint">{latest.short_sha}</code><span className="truncate text-whx-soft" title={latest.subject}>{latest.subject}</span></div></div>}
        {children}
      </div>}
      {actions && <div className="flex flex-wrap items-center gap-2 [&_button]:!min-h-8 [&_button]:!py-1 [&_button]:!text-whx-caption">{actions}</div>}
    </div>
  </section>
}
