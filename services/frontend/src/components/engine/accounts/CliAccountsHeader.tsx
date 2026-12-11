import { translate as uiText } from '../../../lib/workspace/localization'
import { CLI_ENGINES, type CliEngine } from '../../../lib/engine'
import { EngineIcon } from '../EngineIcon'
import { WorkbenchTabs } from '../../presentation/tabs'
import { IconButton } from '../../presentation/workbench'

type Props = {
  engine: CliEngine
  onEngineChange: (engine: CliEngine) => void
  available: boolean
  loading: boolean
  onRefresh: () => void
}

export function CliAccountsHeader({ engine, onEngineChange, available, loading, onRefresh }: Props) {
  return <header className="flex min-w-0 shrink-0 items-center gap-2 border-b border-whx-border-soft bg-whx-surface px-2 py-1.5">
    <WorkbenchTabs label={uiText('Engine da CLI')} value={engine} onChange={onEngineChange}
      className="!min-w-0 !flex-1 !border-0 !bg-transparent !p-0 [&>[data-workbench-tab]]:!px-2"
      items={(['codex', 'claude'] as const).map(id => ({ id, label: CLI_ENGINES[id].label, icon: <EngineIcon engine={id} size={15}/> }))}/>
    <IconButton icon="refresh" label={uiText('Atualizar consumo')} aria-busy={loading} disabled={!available || loading} onClick={onRefresh}
      className={`!size-7 !min-h-7 ${loading ? '[&>svg]:animate-spin motion-reduce:[&>svg]:animate-none' : ''}`}/>
  </header>
}
