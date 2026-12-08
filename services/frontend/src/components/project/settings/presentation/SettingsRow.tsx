import type { ReactNode } from 'react'
import { translate as uiText } from '../../../../lib/workspace/localization'

export function SettingsRow({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  return <div role="group" aria-label={uiText(label)} className="grid min-w-0 items-start gap-2 py-2 @min-[620px]/settings:grid-cols-[minmax(180px,1fr)_minmax(200px,1fr)] @min-[620px]/settings:gap-6">
    <div className="grid min-w-0 gap-1"><strong className="text-whx-label font-medium text-whx-text">{uiText(label)}</strong>{description && <p className="!m-0 max-w-[48ch] !text-whx-caption !leading-relaxed !text-whx-faint">{uiText(description)}</p>}</div>
    <div className="min-w-0 [&>select]:!w-full [&>input:not([type=checkbox])]:!max-w-full">{children}</div>
  </div>
}
