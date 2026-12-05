import type { ReactNode } from 'react'
import { translate as uiText } from '../../../lib/workspace/localization'

export function ProjectTaskListPanel({ children }: { children: ReactNode }) {
  return <div id="project-task-panel" className="project-task-list @container/tasks grid min-h-0 auto-rows-max content-start has-[>[data-empty-state]]:not-has-[>article]:content-center items-start gap-2 [&>article]:order-2 not-has-[>article]:[&>[data-task-columns]]:hidden overflow-x-hidden overflow-y-auto bg-transparent p-3 [[data-task-catalog=true]_&]:px-3 [[data-task-catalog=true]_&]:pb-3" role="tabpanel">
    <div data-task-columns aria-hidden="true" className="order-1 sticky top-0 z-10 hidden min-h-10 grid-cols-[minmax(0,1fr)_116px_110px_112px_36px] items-center gap-5 rounded-md bg-whx-muted px-4 text-whx-label font-medium text-whx-soft @min-[850px]/tasks:grid">
      <span>{uiText('Tarefa')}</span><span>{uiText('Estado')}</span><span>{uiText('Origem')}</span><span>{uiText('Atualizada')}</span><span/>
    </div>
    {children}
  </div>
}
