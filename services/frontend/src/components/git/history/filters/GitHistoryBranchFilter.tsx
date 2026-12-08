import { useId, useState } from 'react'
import type { GitBranch } from '../../../../types'
import { formatMessage, translate as uiText } from '../../../../lib/workspace/localization'
import { ControlPopover, Input } from '../../../presentation/workbench'
import { Icon } from '../../../presentation/chrome/Icon'

export type GitHistoryScope = 'current' | 'selected' | 'all'
export function GitHistoryBranchFilter({ branches, mode, selected, onChange }: {
  branches: GitBranch[]; mode: GitHistoryScope; selected: Set<string>
  onChange: (mode: GitHistoryScope, refs: string[]) => void
}) {
  const [query, setQuery] = useState('')
  const scopeId = useId()
  const current = branches.find(branch => branch.current && !branch.remote)?.name || 'HEAD'
  const summary = mode === 'current' ? current : mode === 'all' ? uiText('Todas as branches') : selected.size === 1 ? [...selected][0] : formatMessage('{count} branches selecionadas', { count: selected.size })
  const filtered = branches.filter(branch => branch.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  function toggle(name: string) {
    const next = new Set(mode === 'selected' ? selected : [])
    if (next.has(name)) next.delete(name); else next.add(name)
    onChange(next.size ? 'selected' : 'current', [...next])
  }
  return <div className="min-w-0 [&>button]:!min-h-8 [&>button]:!h-8 [&>button]:!border-whx-border-soft [&>button]:!bg-whx-control [&>button]:!px-2.5 [&>button]:!text-whx-caption">
    <ControlPopover icon="git" label={uiText('Branches do histórico')} triggerLabel={uiText('Filtrar histórico por branch')} triggerTitle={summary} density="compact" alignment="end"
      triggerAdornment={<><span className="max-w-[180px] truncate text-whx-soft">{summary}</span><span className="rotate-90 text-whx-faint"><Icon name="chevron" size={11}/></span></>}>
      {close => <>
        <div role="radiogroup" aria-label={uiText('Âmbito do histórico')} className="grid gap-0.5">
          {(['current', 'all'] as const).map(value => <label key={value} className="!m-0 !flex !min-h-8 cursor-pointer !items-center !gap-2 rounded-md !px-2 !py-1 text-whx-label hover:bg-whx-hover"><input type="radio" name={scopeId} checked={mode === value} onChange={() => { onChange(value, []); close() }} className="!m-0 !size-3.5 !min-h-0 !min-w-0 !p-0 accent-whx-accent"/><span className="min-w-0 flex-1">{uiText(value === 'current' ? 'Branch atual' : 'Todas as branches')}</span>{value === 'current' && <small className="max-w-24 truncate font-mono text-whx-caption text-whx-faint" title={current}>{current}</small>}</label>)}
        </div>
        <div className="grid gap-2 border-t border-whx-border-soft pt-2">
          <label className="!m-0 !grid !gap-1.5 text-whx-caption text-whx-faint [&>input]:!h-7 [&>input]:!text-whx-caption"><span>{uiText('Selecionar branches')}</span><Input type="search" aria-label={uiText('Pesquisar branches do histórico')} placeholder={uiText('Pesquisar branch…')} value={query} onChange={event => setQuery(event.target.value)}/></label>
          <div role="group" aria-label={uiText('Branches específicas')} className="grid max-h-56 gap-0.5 overflow-y-auto">
            {filtered.map(branch => <label key={branch.name} className="!m-0 !flex !min-h-8 cursor-pointer !items-center !gap-2 rounded-md !px-2 !py-1 hover:bg-whx-hover"><input type="checkbox" aria-label={branch.name} checked={mode === 'selected' && selected.has(branch.name)} onChange={() => toggle(branch.name)} className="!m-0 !size-3.5 !min-h-0 !min-w-0 shrink-0 !p-0 accent-whx-accent"/><Icon name={branch.remote ? 'network' : 'git'} size={13}/><span className="min-w-0 flex-1 truncate text-whx-label" title={branch.name}>{branch.name}</span>{branch.current && <small className="text-whx-caption text-whx-faint">{uiText('Atual')}</small>}</label>)}
            {!filtered.length && <p className="!m-0 px-2 py-3 !text-whx-caption !text-whx-faint">{uiText('Nenhuma branch corresponde à pesquisa.')}</p>}
          </div>
        </div>
      </>}
    </ControlPopover>
  </div>
}
