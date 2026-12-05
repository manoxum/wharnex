import { useContext } from 'react'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { ToolMetrics } from '../../../presentation/tools'
import { IconButton, PanelHeader } from '../../../presentation/workbench'
import { PanelInlineChrome } from '../../../presentation/workbench/chrome'

export function KnowledgeSummary({ counts, loading, onRefresh, onClose }: {
  counts?: { revision: number; entries: number; operational: number }
  loading: boolean
  onRefresh: () => void
  onClose: () => void
}) {
  const inlineChrome = useContext(PanelInlineChrome)

  return <div data-knowledge-summary className="flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-whx-border-soft px-3 py-1.5">
    {counts && <ToolMetrics label={uiText('Resumo do conhecimento')}
      className="!m-0 !min-w-0 !shrink !gap-x-3 !gap-y-1 !border-0 !bg-transparent !p-0 @min-[560px]:!gap-x-5 [&>div]:!gap-2 [&>div]:!bg-transparent [&>div]:!py-0 [&_dd]:!text-whx-label [&_dd]:!font-semibold"
      items={[
        { label: uiText('Revisão'), value: `r${counts.revision}`, icon: 'knowledge' },
        { label: uiText('Registos'), value: counts.entries, icon: 'list' },
        { label: uiText('auto-evolução'), value: counts.operational, icon: 'activity' },
      ]}/>}
    <div className="ml-auto flex shrink-0 items-center [&>header:not(.sr-only)]:!min-h-0 [&>header:not(.sr-only)]:!border-0 [&>header:not(.sr-only)]:!bg-transparent [&>header:not(.sr-only)]:!p-0">
      <PanelHeader title={uiText('Conhecimento do projeto')} actions={<>
        <IconButton label={uiText('Atualizar conhecimentos')} icon="refresh" disabled={loading} onClick={onRefresh}/>
        <IconButton label={uiText('Fechar conhecimentos')} icon="close" onClick={onClose}/>
      </>}/>
      {inlineChrome && <div data-panel-toolbar-slot className="flex shrink-0 items-center empty:hidden"/>}
    </div>
  </div>
}
