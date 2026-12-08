import { translate as uiText } from '../../../../lib/workspace/localization'
import type { ReactNode } from 'react'

export function SettingsPage({ title, description, children, actions }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return <section className="@container/settings mx-auto grid min-w-0 w-full max-w-[960px] content-start gap-5 px-6 py-5 max-[760px]:gap-3 max-[760px]:p-3">
    <header className="flex min-w-0 flex-wrap items-start justify-between gap-3 border-b border-whx-border-soft pb-4"><div className="grid min-w-0 flex-1 gap-1.5">
      <h3 title={description && uiText(description)} aria-description={description && uiText(description)} className="!m-0 !text-whx-title !font-semibold !leading-snug !text-whx-text">{uiText(title)}</h3>
      {description && <p className="!m-0 max-w-[65ch] !text-whx-caption !leading-relaxed !text-whx-faint">{uiText(description)}</p>}
    </div>{actions && <div className="shrink-0">{actions}</div>}</header>{children}
  </section>
}
export function SettingsGroup({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="grid min-w-0 gap-2 border-t border-whx-border-soft pt-4 first:border-t-0 first:pt-0 [&:nth-child(2)]:border-t-0 [&:nth-child(2)]:pt-0"><div><h4 className="!m-0 !text-whx-label !font-semibold !text-whx-text">{uiText(title)}</h4>{description && <p className="!mb-0 !mt-1 !text-whx-caption !leading-relaxed !text-whx-faint">{uiText(description)}</p>}</div>{children}</section>
}
