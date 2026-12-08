import type { GitOverview, GitUnpushedOverview } from '../../../../types'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { Button } from '../../../presentation/workbench'
import { GitStatusState } from '../../review/presentation/empty'

export function UnpushedEmptyState({ overview, latest, onWorking, onHistory }: {
  overview: GitUnpushedOverview; latest?: GitOverview['commits'][number]; onWorking?: () => void; onHistory?: () => void
}) {
  return <GitStatusState label="Estado dos commits pendentes" title="Sem commits por publicar"
    description={overview.has_upstream ? 'Não há commits locais pendentes de envio.' : 'Não há commits pendentes. Esta branch ainda não tem upstream configurado.'}
    success={overview.has_upstream} branch={overview.branch} upstream={overview.has_upstream ? overview.upstream : undefined} latest={latest}
    actions={onWorking || onHistory ? <>
      {onWorking && <Button icon="edit" onClick={onWorking} className="!min-h-8 !px-2.5 !py-1 !text-whx-caption">{uiText('Ver alterações locais')}</Button>}
      {onHistory && <Button tone="quiet" icon="history" onClick={onHistory} className="!min-h-8 !px-2.5 !py-1 !text-whx-caption">{uiText('Ver histórico')}</Button>}
    </> : undefined}/>
}
