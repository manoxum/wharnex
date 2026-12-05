import type { KnowledgeCategory } from '../../../../types'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { ToolSearch } from '../../../presentation/tools'
import { Button, Select } from '../../../presentation/workbench'

export function KnowledgeFilters({ query, onQuery, category, onCategory, categories, labels, consolidate, disabled, pending, preparing }: {
  query: string; onQuery: (value: string) => void; category: KnowledgeCategory | ''; onCategory: (value: KnowledgeCategory | '') => void
  categories: string[]; labels: Record<KnowledgeCategory, string>; consolidate?: () => void; disabled: boolean; pending: boolean; preparing: boolean
}) {
  return <div className="grid shrink-0 gap-3 border-b border-whx-border-soft bg-whx-side p-3">
    <ToolSearch label={uiText('Pesquisar conhecimentos')} clearLabel="Limpar pesquisa" value={query} onChange={onQuery}/>
    <Select aria-label={uiText('Filtrar categoria de conhecimento')} className="!w-full" value={category} onChange={(event) => onCategory(event.target.value as KnowledgeCategory | '')}>
      <option value="">{uiText('Todas as categorias')}</option>
      {categories.map((value) => <option key={value} value={value}>{uiText(labels[value as KnowledgeCategory] || value)}</option>)}
    </Select>
    {consolidate && <Button tone="primary" icon="sparkles" disabled={disabled} onClick={consolidate} title={pending ? uiText('A consolidação deste catálogo já está em curso neste chat') : uiText('Enviar o catálogo completo ao GPT para deduplicar, reconciliar e reorganizar')}>{pending ? uiText('Consolidação em curso') : preparing ? uiText('A preparar…') : uiText('Consolidar com GPT')}</Button>}
  </div>
}
