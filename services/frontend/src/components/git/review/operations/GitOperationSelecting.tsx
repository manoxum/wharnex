import { useEffect, useState } from 'react'
import type { GitOperation } from './operationTypes'
import { Button } from '../../../presentation/workbench'
import { Icon } from '../../../presentation/chrome/Icon'
import { useInternalWindowHeaderControls } from '../../../workspace/window/chrome/headerControls'
import { translate as uiText } from '../../../../lib/workspace/localization'

export function GitOperationSelecting({ operation, onClose }: { operation: GitOperation; onClose: () => void }) {
  const [selected, setSelected] = useState<Set<string>>(() => initialSelection(operation))
  const [query, setQuery] = useState('')
  const controls = useInternalWindowHeaderControls()
  const availableTargets = (operation.targets || []).filter((target) => target.available !== false)
  const targets = (operation.targets || []).filter(target => `${target.label} ${target.branch} ${target.detail || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  useEffect(() => { setSelected(initialSelection(operation)); setQuery('') }, [operation])
  return <>
    <header className="flex shrink-0 items-center gap-3 border-b border-whx-border-soft !px-5 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-whx-primary/10 text-whx-primary"><Icon name="git" size={18}/></span>
      <div className="min-w-0 flex-1"><h2 className="!m-0 !text-whx-body !font-semibold !text-whx-text">{operation.title}</h2><p className="!m-0 !mt-0.5 !text-whx-caption !text-whx-faint">Git · {operation.targets?.length || 0} repositories</p></div>
      {controls}
    </header>
    <div className="grid shrink-0 gap-3 px-5 pb-3 pt-4">
      <p className="!m-0 !text-whx-label !leading-relaxed !text-whx-soft">{operation.detail}</p>
      <div className="flex items-center gap-3"><label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-whx-border bg-whx-control px-3 text-whx-faint"><Icon name="search" size={14}/><input aria-label="Find repositories" placeholder="Find repositories…" value={query} onChange={event => setQuery(event.target.value)} className="!h-full !w-0 !min-w-0 !flex-1 !border-0 !bg-transparent !p-0 !font-sans !text-whx-label !text-whx-text !shadow-none !outline-none !ring-0"/></label>
      <Button tone="quiet" onClick={() => setSelected(new Set(availableTargets.map((target) => target.path)))} disabled={selected.size === availableTargets.length}>{uiText('Todos')}</Button><Button tone="quiet" onClick={() => setSelected(new Set())} disabled={selected.size === 0}>{uiText('Nenhum')}</Button></div>
    </div>
    <ul className="!m-0 flex min-h-0 list-none flex-col gap-1 overflow-y-auto !px-3 !pb-3 !pt-0" aria-label="Repositórios para a operação">{targets.map((target) => {
      const enabled = target.available !== false
      const detail = target.detail ? `${target.branch} · ${target.detail}` : target.branch
      const checked = selected.has(target.path)
      return <li key={target.path || '__root__'}><label className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${checked ? 'border-whx-primary/25 bg-whx-primary/5' : 'border-transparent hover:bg-whx-hover'} ${enabled ? '' : 'cursor-not-allowed opacity-40'}`}>
        <input className="!m-0 size-4 shrink-0 accent-whx-primary" type="checkbox" aria-label={`Executar em ${target.label}`} disabled={!enabled} checked={checked} onChange={() => setSelected((current) => toggleTarget(current, target.path))}/>
        <span className="text-whx-faint"><Icon name={target.path ? 'folder' : 'git'} size={18}/></span>
        <span className="min-w-0 flex-1"><strong className="block break-words text-whx-label font-semibold text-whx-text">{target.label}</strong><small className="mt-1 block break-all font-mono text-whx-caption leading-relaxed text-whx-faint" title={detail}>{detail}</small></span>
        <span className="flex shrink-0 gap-1.5 font-mono text-whx-caption" aria-label={`${target.ahead || 0} para enviar e ${target.behind || 0} para receber`}><b className={`rounded-md px-1.5 py-1 font-medium ${target.ahead ? 'bg-whx-primary/10 text-whx-primary' : 'text-whx-faint'}`} title={`${target.ahead || 0} commit(s) para enviar`}>↑ {target.ahead || 0}</b><b className={`rounded-md px-1.5 py-1 font-medium ${target.behind ? 'bg-whx-warning/10 text-whx-warning' : 'text-whx-faint'}`} title={`${target.behind || 0} commit(s) para receber`}>↓ {target.behind || 0}</b></span>
      </label></li>
    })}{targets.length === 0 && <li className="p-6 text-center text-whx-label text-whx-faint">No repositories found.</li>}</ul>
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-whx-border-soft bg-whx-bg px-5 py-3"><span className="text-whx-caption text-whx-faint">{selected.size} de {availableTargets.length} selecionado(s)</span><div className="flex gap-2"><Button onClick={onClose}>{uiText('Cancelar')}</Button><Button tone="primary" disabled={selected.size === 0} onClick={() => operation.onConfirmTargets?.(Array.from(selected))}>{uiText('Continuar')} ({selected.size})</Button></div></footer>
  </>
}
function initialSelection(operation: GitOperation) {
  const allowed = (operation.targets || []).filter((target) => target.available !== false).map((target) => target.path)
  return new Set(operation.defaultTargets?.length ? operation.defaultTargets.filter((path) => allowed.includes(path)) : allowed)
}
function toggleTarget(current: Set<string>, path: string) { const next = new Set(current); if (next.has(path)) next.delete(path); else next.add(path); return next }
