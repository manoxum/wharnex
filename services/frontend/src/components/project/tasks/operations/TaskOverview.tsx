import { translate as uiText } from '../../../../lib/workspace/localization'
import { Icon, type IconName } from '../../../presentation/chrome/Icon'
import { IconButton, Input, PanelHeader, Select } from '../../../presentation/workbench'

export function TaskOverview({ counts, runningCount, attentionCount, query, source, onQuery, onSource, onClose }: {
  counts: { queue: number; completed: number }; runningCount: number; attentionCount: number; query: string; source: string
  onQuery: (query: string) => void; onSource: (source: string) => void; onClose: () => void
}) {
  const metrics: Array<{ label: string; value: number; icon: IconName; tone: string }> = [
    { label: uiText('Ativas'), value: counts.queue, icon: 'check', tone: 'text-whx-success' },
    { label: uiText('Em execução'), value: runningCount, icon: 'play', tone: 'text-whx-soft' },
    { label: uiText('Atenção'), value: attentionCount, icon: 'alert', tone: attentionCount ? 'text-whx-danger' : 'text-whx-faint' },
  ]
  return <>
    <div className="contents">
      <PanelHeader title={uiText('Tarefas do projeto')} actions={<IconButton label={uiText('Fechar tarefas')} icon="close" onClick={onClose}/>}/>
    </div>
    <div data-task-overview className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-whx-border-soft px-3 py-2">
    <dl aria-label={uiText('Resumo operacional')} className="!m-0 flex min-w-0 max-w-full shrink-0 flex-wrap gap-x-3 gap-y-1">
      {metrics.map((metric) => <div key={metric.label} className="flex items-center gap-2 text-whx-label"><dt className="flex items-center gap-2 text-whx-soft"><span className={metric.tone}><Icon name={metric.icon} size={16}/></span>{metric.label}</dt><dd className={`!m-0 font-semibold tabular-nums ${metric.tone}`}>{metric.value}</dd></div>)}
    </dl>
    <div className="grid min-w-0 max-w-[560px] flex-1 basis-[360px] grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-2" role="group" aria-label={uiText('Pesquisa e origem das tarefas')}>
      <label className="relative flex min-w-0 items-center"><span className="pointer-events-none absolute left-2.5 text-whx-faint"><Icon name="search" size={16}/></span><Input className="!h-8 !min-h-8 !w-full !pl-9 !text-whx-label" value={query} onChange={(event) => onQuery(event.target.value)} placeholder={uiText('Pesquisar tarefas…')} aria-label={uiText('Pesquisar tarefas')}/></label>
      <Select className="!h-8 !min-h-8 !py-1 !text-whx-label" value={source} onChange={(event) => onSource(event.target.value)} aria-label={uiText('Filtrar tarefas por origem')}><option value="all">{uiText('Todas as origens')}</option><option value="chat">Chats</option><option value="worker">Workers</option><option value="translation">{uiText('Traduções')}</option><option value="release">Releases</option><option value="todo">TODO</option><option value="system">{uiText('Sistema')}</option></Select>
    </div>
    </div>
  </>
}
