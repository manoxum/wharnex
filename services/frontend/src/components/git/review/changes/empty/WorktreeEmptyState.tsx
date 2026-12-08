import { formatMessage, translate as uiText } from '../../../../../lib/workspace/localization'
import type { GitRepositoryOverviewEntry } from '../../../../../lib/git/workflow/gitProjectOverview'
import { Button } from '../../../../presentation/workbench'
import { Icon } from '../../../../presentation/chrome/Icon'
import { worktreeState } from './worktreeState'
import { GitStatusState } from '../../presentation/empty'

export function WorktreeEmptyState({ entries, onPending, onHistory }: {
  entries: GitRepositoryOverviewEntry[]; onPending: () => void; onHistory?: () => void
}) {
  const state = worktreeState(entries)
  const clean = state.kind === 'clean'
  const title = clean ? 'Sem alterações por commitar' : state.kind === 'operation' ? 'Operação Git em curso' : 'Estado do projeto incompleto'
  const description = clean ? 'Os repositórios verificados não têm alterações locais.' : state.kind === 'operation'
    ? 'Conclua a operação em curso antes de continuar a revisão.'
    : 'Não foi possível confirmar o estado de todos os ficheiros e repositórios.'
  return <GitStatusState label="Estado das alterações locais" title={title} description={description} success={clean} branch={state.branch} upstream={state.upstream} latest={state.latest} actions={state.outgoing > 0 || onHistory ? <>
        {state.outgoing > 0 && <Button icon="arrow-up" onClick={onPending} className="!min-h-8 !px-2.5 !py-1 !text-whx-caption">{uiText('Rever commits pendentes')}</Button>}
        {onHistory && <Button tone="quiet" icon="history" onClick={onHistory} className="!min-h-8 !px-2.5 !py-1 !text-whx-caption">{uiText('Ver histórico')}</Button>}
    </> : undefined}>
    {state.outgoing > 0 && <span className="inline-flex items-center gap-2 text-whx-soft"><Icon name="arrow-up" size={13}/>{formatMessage('{count} commit(s) por publicar', { count: state.outgoing })}</span>}
    {state.incoming > 0 && <span className="inline-flex items-center gap-2 text-whx-soft"><Icon name="arrow-down" size={13}/>{formatMessage('{count} commit(s) por receber', { count: state.incoming })}</span>}
  </GitStatusState>
}
