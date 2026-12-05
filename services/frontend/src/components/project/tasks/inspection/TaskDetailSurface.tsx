import { useEffect, useRef, type ReactNode } from 'react'
import { IconButton, StatusBadge } from '../../../presentation/workbench'
import { TaskRequestCopy } from './TaskRequestCopy'
import { translate as uiText } from '../../../../lib/workspace/localization'

export function TaskDetailSurface({ title, description, state, attention, request, onClose, children }: {
  title: string; description: string; state: string; attention: boolean; request: string
  onClose: () => void; children: ReactNode
}) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const opener = document.activeElement
    close.current?.focus()
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus() }
  }, [request])

  return <aside data-task-detail aria-label={uiText('Detalhes da tarefa')} className="pointer-events-auto flex h-full w-[min(100%,400px)] flex-col overflow-hidden rounded-xl border border-whx-border bg-whx-surface shadow-lg @max-[600px]/desk:w-full"
    onKeyDown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) { event.stopPropagation(); onClose() } }}>
    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-whx-border-soft bg-whx-surface p-5">
      <div className="grid min-w-0 gap-2">
        <StatusBadge tone={attention ? 'warning' : 'info'} icon={attention ? 'alert' : 'list'}>{uiText(state)}</StatusBadge>
        <h2 className="!m-0 break-words !text-whx-title !font-semibold !text-whx-text">{title}</h2>

      </div>
      <IconButton ref={close} icon="close" label={uiText('Fechar detalhes da tarefa')} onClick={onClose}/>
    </header>
    <div className="min-h-0 flex-1 overflow-auto [&_.project-task-detail-grid]:!gap-4 [&_.project-task-detail-grid]:!p-5 [&_.project-task-detail-grid_>section]:!rounded-none [&_.project-task-detail-grid_>section]:!border-0 [&_.project-task-detail-grid_>section]:!border-b [&_.project-task-detail-grid_>section]:!border-whx-border-soft [&_.project-task-detail-grid_header]:!text-whx-label [&_.project-task-detail-grid_header]:!px-0 [&_.project-task-detail-grid_header]:!py-3 [&_.project-task-detail-grid_p]:!text-whx-label [&_.project-task-detail-grid_p]:!leading-relaxed [&_.project-task-detail-grid_code]:!text-whx-caption [&_.project-task-detail-grid_small]:!text-whx-caption [&_.project-task-detail-grid_b]:!text-whx-label [&_.project-task-detail-grid_summary]:!text-whx-label">
      <TaskRequestCopy key={request} description={description}/>
      <details className="border-b border-whx-border-soft px-5 py-3 text-whx-caption text-whx-faint"><summary className="cursor-pointer">{uiText('Identificação da solicitação')}</summary><code className="mt-2 block break-all">{request}</code></details>
      {children}
    </div>
  </aside>
}
