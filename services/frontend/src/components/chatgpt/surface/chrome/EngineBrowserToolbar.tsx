import type { ReactNode } from 'react'
import { Icon, type IconName } from '../../../presentation/chrome/Icon'
import { IconButton } from '../../../presentation/workbench'

export type BrowserToolAction = { icon: IconName; label: string; onClick: () => void; disabled?: boolean; title?: string }

export function EngineBrowserToolbar({ title, url, loading, actions, children }: {
  title: string; url: string; loading: boolean; actions: BrowserToolAction[]; children: ReactNode
}) {
  return <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-whx-border-soft bg-whx-surface px-2.5 py-2" aria-label="Navegador do Engine">
    <div className="desktop-browser-controls flex flex-wrap items-center gap-0.5" role="group" aria-label="Ações do navegador">
      {actions.map((action) => <IconButton key={action.label} {...action} className="!size-7 !min-h-7"/>)}
    </div>
    <div className="flex min-h-8 min-w-0 flex-[1_1_10rem] items-center gap-2 rounded-md border border-whx-border-soft bg-whx-control px-2.5" title={url}>
      <span className={loading ? 'shrink-0 text-whx-warning' : 'shrink-0 text-whx-faint'} aria-hidden="true"><Icon name={loading ? 'clock' : 'link'} size={13}/></span>
      <span className="shrink-0 font-mono text-whx-caption text-whx-soft">{browserHost(url)}</span>
      <strong className="min-w-0 truncate border-l border-whx-border-soft pl-2 text-whx-caption font-medium text-whx-faint">{title}</strong>
    </div>
    <div className="desktop-chatgpt-toolbar-status flex min-w-0 flex-wrap items-center gap-1.5">{children}</div>
  </header>
}

function browserHost(value: string) {
  try { return new URL(value).host || 'chatgpt.com' } catch { return 'chatgpt.com' }
}
