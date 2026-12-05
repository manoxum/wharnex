import { useState } from 'react'
import type { WorkScope } from '../../../lib/engine/work'
import { useCliWork } from '../../../lib/engine/work'
import { Button } from '../../presentation/workbench'
import { Icon } from '../../presentation/chrome/Icon'
import { CliReviewDialog } from './ReviewDialog'
export function CliWorkCompletion({ scope, sessionId }: { scope: WorkScope; sessionId: string }) {
  const work = useCliWork(scope)
  const [open, setOpen] = useState(false)
  if (work.state !== 'idle' || !work.native?.completed) return null
  const pending = work.tasks.filter(task => task.status === 'pending' || task.status === 'in_progress').length
  return <div className="flex shrink-0 items-center gap-3 rounded-lg border border-whx-border-soft bg-whx-surface px-3 py-2" role="region" aria-label="Resultado do trabalho da CLI">
    <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${pending ? 'bg-whx-warning/10 text-whx-warning' : 'bg-whx-success/10 text-whx-success'}`}><Icon name={pending ? 'alert' : 'check'} size={16}/></span>
    <span className="grid min-w-0 flex-1 gap-0.5" role="status"><strong className="text-whx-label font-medium text-whx-text">{scope.engine === 'claude' ? 'Claude Code' : 'Codex'} · Response finished{pending ? ` · ${pending} task${pending === 1 ? '' : 's'} pending` : ''}</strong><span className="truncate text-whx-caption text-whx-faint">{work.summary || 'The CLI finished its response. Review the summary and Git changes.'}</span></span>
    <Button icon="git" onClick={() => setOpen(true)}>Review changes</Button>
    {open && <CliReviewDialog sessionId={sessionId} summary={work.summary} truncated={work.native.summaryTruncated} baseline={work.baseline} onClose={() => setOpen(false)}/>}
  </div>
}
