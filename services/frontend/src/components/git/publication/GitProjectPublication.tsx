import { repositoryOutgoing, type GitRepositoryOverviewEntry as Entry } from '../../../lib/git/workflow/gitProjectOverview'
import { formatMessage, translate as uiText } from '../../../lib/workspace/localization'
import { Button } from '../../presentation/workbench'
import { ToolToolbar } from '../../presentation/tools'
import { GitRepositorySummary } from '../history/GitRepositorySummary'
import { pushUnavailableReason } from '../review/changes/gitChangesModel'
import { useGitPublication } from './useGitPublication'

type Props = Parameters<typeof useGitPublication>[0] & {
  entries: Entry[]
  summaryEntries: Entry[]
  compact?: boolean
  disabled: boolean
}

export function GitProjectPublication({ entries, summaryEntries, disabled, compact = false, ...params }: Props) {
  const { pushProject } = useGitPublication(params)
  const reason = pushUnavailableReason(entries)
  const submodules = entries.filter((entry) => !entry.repository.root).length
  const outgoing = entries.reduce((total, entry) => total + repositoryOutgoing(entry), 0)
  if (compact) return <section aria-label={uiText('Publicação completa do projeto')} className="flex max-w-sm flex-col items-end gap-1">
    <Button tone={outgoing > 0 ? 'primary' : 'neutral'} icon="arrow-up" disabled={disabled || !entries.length || Boolean(reason)} title={reason || formatMessage('{count} submódulo(s) e superprojeto · Enviar os commits existentes após revisão conjunta', { count: submodules })} onClick={() => void pushProject()}>{uiText('Publicar projeto')}</Button>
    {reason && <span role="status" title={reason} className="max-w-full truncate text-whx-caption text-whx-warning">{reason.replace(': ', ' — ')}</span>}
  </section>
  return <div className="flex min-w-0 w-full flex-col border-b border-whx-border-soft bg-whx-side pb-2">
    <GitRepositorySummary entries={summaryEntries}/>
    <section className="w-full" aria-label={uiText('Publicação completa do projeto')}><ToolToolbar>
      <div className="min-w-0 flex-[1_1_11rem] text-whx-caption text-whx-faint">
        <span className="text-whx-caption! text-whx-faint!">{formatMessage('Publicar commits existentes · {count} submódulo(s) e superprojeto', { count: submodules })}</span>
        {reason && <p className="m-0 text-whx-caption! text-whx-warning!" role="status">{reason.replace(': ', ' — ')}</p>}
      </div>
      <Button icon="arrow-up" disabled={disabled || !entries.length || Boolean(reason)} title={reason || uiText('Enviar os commits existentes de todos os submódulos e do superprojeto, após revisão conjunta')} onClick={() => void pushProject()}>{uiText('Publicar projeto')}</Button>
    </ToolToolbar></section>
  </div>
}
