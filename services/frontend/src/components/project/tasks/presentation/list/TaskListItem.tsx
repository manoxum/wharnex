import { useState, type ReactNode } from 'react'
import { translate as uiText } from '../../../../../lib/workspace/localization'
import { IconButton } from '../../../../presentation/workbench'

type Disposition = 'queue' | 'completed' | 'archived'
type Source = 'chat' | 'worker' | 'translation' | 'release' | 'todo' | 'system'
export type TaskListItemProps = {
  disposition: Disposition; failed: boolean; source: Source; sourceLabel: string; sourceIcon: ReactNode
  stateLabel: string; title: string; updatedAt: string; updatedLabel: string; prompt: string
  rootRequestId: string; metadata: ReactNode; onGoToChat?: () => void
  renderDetails: () => ReactNode; onInspect?: () => void; selected?: boolean
}
const tones = {
  queue: 'text-whx-warning bg-[color-mix(in_srgb,var(--theme-warning)_10%,transparent)]',
  completed: 'text-whx-success bg-[color-mix(in_srgb,var(--theme-success)_10%,transparent)]',
  archived: 'text-whx-faint bg-whx-muted',
  failed: 'text-whx-danger bg-[color-mix(in_srgb,var(--theme-danger)_10%,transparent)]',
}

/** A reading-first row in the catalogue and an intrinsic-height card in a supporting queue. */
export function TaskListItem({ disposition, failed, sourceLabel, sourceIcon, stateLabel, title, updatedAt, updatedLabel, prompt, rootRequestId, metadata, onGoToChat, renderDetails, onInspect, selected = false }: TaskListItemProps) {
  const [opened, setOpened] = useState(false)
  const preview = opened || prompt.length <= 320 ? prompt : `${prompt.slice(0, 320)}…`
  return <article data-project-task-card data-selected={selected} className="group relative grid h-auto min-w-0 self-start content-start grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-lg border border-whx-border-soft bg-whx-surface p-4 transition-colors hover:bg-whx-hover data-[selected=true]:bg-whx-accent-soft data-[selected=true]:border-whx-accent @min-[850px]/tasks:min-h-[84px] @min-[850px]/tasks:grid-cols-[minmax(0,1fr)_116px_110px_112px_36px] @min-[850px]/tasks:gap-x-5 @min-[850px]/tasks:gap-y-1 @min-[850px]/tasks:rounded-none @min-[850px]/tasks:border-0 @min-[850px]/tasks:border-b @min-[850px]/tasks:border-whx-border-soft @min-[850px]/tasks:bg-transparent @min-[850px]/tasks:hover:bg-whx-hover @min-[850px]/tasks:data-[selected=true]:bg-whx-accent-soft">
    <header className="col-span-2 flex min-w-0 items-center gap-3 @min-[850px]/tasks:col-span-1 @min-[850px]/tasks:col-start-1 @min-[850px]/tasks:row-start-1">
      <span aria-hidden="true" className="shrink-0 text-whx-soft [&_svg]:size-5">{sourceIcon}</span>
      {onInspect ? <button type="button" aria-label={`Detalhes de ${title}`} aria-pressed={selected} onClick={onInspect} className="!m-0 !min-h-0 !min-w-0 !rounded !border-0 !bg-transparent !p-0 !text-left !text-whx-body !font-semibold !leading-snug !text-whx-text !shadow-none focus-visible:!outline-whx-focus [overflow-wrap:anywhere] line-clamp-2">{title}</button>
        : <strong className="min-w-0 text-whx-body font-semibold leading-snug text-whx-text [overflow-wrap:anywhere] line-clamp-2">{title}</strong>}
    </header>
    <p className={`!m-0 col-span-2 !h-auto !min-h-0 !text-whx-label !leading-relaxed !text-whx-soft [overflow-wrap:anywhere] @min-[850px]/tasks:col-span-1 @min-[850px]/tasks:col-start-1 @min-[850px]/tasks:row-start-2 @min-[850px]/tasks:pl-8 ${opened ? '!block !overflow-visible' : '!line-clamp-3 @min-[850px]/tasks:!line-clamp-2'}`}>{preview}</p>
    <span data-task-state className={`inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-whx-label font-medium @min-[850px]/tasks:col-start-2 @min-[850px]/tasks:row-span-2 @min-[850px]/tasks:row-start-1 ${tones[failed ? 'failed' : disposition]}`}><i aria-hidden="true" className="size-1.5 rounded-full bg-current"/>{uiText(stateLabel)}</span>
    <span data-task-source className="inline-flex items-center gap-2 text-whx-label text-whx-soft @min-[850px]/tasks:col-start-3 @min-[850px]/tasks:row-span-2 @min-[850px]/tasks:row-start-1 [&_svg]:size-4">{sourceIcon}{uiText(sourceLabel)}</span>
    <time className="whitespace-nowrap text-whx-label text-whx-faint @min-[850px]/tasks:col-start-4 @min-[850px]/tasks:row-span-2 @min-[850px]/tasks:row-start-1" dateTime={updatedAt}>{updatedLabel}</time>
    <div className="flex justify-end gap-1 @min-[850px]/tasks:col-start-5 @min-[850px]/tasks:row-span-2 @min-[850px]/tasks:row-start-1">
      {onGoToChat && <IconButton icon="external" label={uiText('Ver chat')} onClick={onGoToChat}/>}
    </div>
    {!onInspect && <details className="col-span-full min-w-0 border-t border-whx-border-soft pt-2 text-whx-caption text-whx-faint" onToggle={(event) => setOpened(event.currentTarget.open)}>
      <summary className="cursor-pointer rounded px-1 py-1 focus-visible:outline-whx-focus">{uiText('Detalhes, planos, execuções, logs e metadados')}</summary>
      <div className="grid min-w-0 gap-2 pt-2"><code className="break-all font-mono text-whx-caption text-whx-faint">{rootRequestId}</code><div className="flex min-w-0 flex-wrap gap-2 [&>span]:break-words">{metadata}</div>{opened ? renderDetails() : null}</div>
    </details>}
  </article>
}
