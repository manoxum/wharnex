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
  return <div className="flex shrink-0 items-center gap-3 border-t border-whx-border-soft bg-whx-surface px-3 py-2" role="region" aria-label="Resultado do trabalho da CLI">
    <Icon name="check" size={16}/><span className="min-w-0 flex-1 truncate text-whx-label text-whx-soft">{work.summary || 'A CLI terminou o trabalho.'}</span>
    <Button icon="git" onClick={() => setOpen(true)}>Resumo e diffs</Button>
    {open && <CliReviewDialog sessionId={sessionId} summary={work.summary} truncated={work.native.summaryTruncated} baseline={work.baseline} onClose={() => setOpen(false)}/>}
  </div>
}
