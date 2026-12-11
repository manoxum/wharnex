import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { useEffect, useState } from 'react'
import type { WorkScope } from '../../../lib/engine/work'
import { useCliWork } from '../../../lib/engine/work'
import { IconButton } from '../../presentation/workbench'
import { Icon } from '../../presentation/chrome/Icon'
import { CliReviewDialog } from './ReviewDialog'

const NOTICE_DURATION_MS = 3 * 60_000

export function CliWorkCompletion({ scope, sessionId }: {
  scope: WorkScope; sessionId: string
}) {
  const work = useCliWork(scope)
  const [reviewKey, setReviewKey] = useState('')
  const [expiredAt, setExpiredAt] = useState('')
  const completion = work.state === 'idle' && work.native?.completed ? work.native : undefined
  const completedAt = completion?.at || ''
  const completionKey = `${sessionId}:${work.boundary}:${completedAt}`
  const deadline = Date.parse(completedAt) + NOTICE_DURATION_MS
  const showNotice = Boolean(completedAt && completedAt !== expiredAt && deadline > Date.now())

  useEffect(() => {
    if (!showNotice) return
    const timer = window.setTimeout(() => setExpiredAt(completedAt), Math.max(0, deadline - Date.now()))
    return () => window.clearTimeout(timer)
  }, [completedAt, deadline, showNotice])

  const pending = work.tasks.filter(task => task.status === 'pending' || task.status === 'in_progress').length
  if (!completion) return null

  return <div className="flex min-w-0 items-center gap-1.5">
    {showNotice && <span role="status" className={`inline-flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-whx-caption font-medium motion-safe:transition-opacity motion-safe:duration-200 motion-safe:starting:opacity-0 ${pending ? 'bg-whx-warning/10 text-whx-warning' : 'bg-whx-success/10 text-whx-success'}`}>
      <Icon name={pending ? 'alert' : 'check'} size={13}/>
      <span className="truncate">{uiText('Response finished')}{pending > 0 && ` · ${formatMessage(pending === 1 ? '{count} task pending' : '{count} tasks pending', { count: pending })}`}</span>
    </span>}
    <IconButton icon="git" label={uiText('Review changes')} onClick={() => setReviewKey(completionKey)} className="!size-7 !min-h-7 !rounded-md !text-whx-soft hover:!bg-whx-hover"/>
    {reviewKey === completionKey && <CliReviewDialog sessionId={sessionId} summary={work.summary} truncated={completion.summaryTruncated} baseline={work.baseline} onClose={() => setReviewKey('')}/>}
  </div>
}
