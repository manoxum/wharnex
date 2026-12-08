import { Replace, ReplaceAll } from 'lucide-react'
import { Button } from '../../../presentation/workbench'
import { searchActionClass, searchInputRowClass } from './SearchControls'

export function ReplaceControls({ value, onChange, onReplace, confirmation, busy, canReplace, canReplaceAll, count }: {
  value: string
  onChange: (value: string) => void
  onReplace: (all: boolean) => void
  confirmation: boolean
  busy: boolean
  canReplace: boolean
  canReplaceAll: boolean
  count: number
}) {
  return <div className="grid gap-1.5">
    <div className={searchInputRowClass}>
      <input className="!h-6 !min-w-0 !flex-1 !rounded-none !border-0 !bg-transparent !p-0 !font-sans !text-[12px] !text-whx-text !shadow-none !outline-none"
        aria-label="Texto de substituição" placeholder="Substituir por…" title="Deixe vazio para remover o texto encontrado"
        value={value} disabled={busy} onChange={(event) => onChange(event.target.value)} />
      <div className="flex shrink-0 items-center gap-0.5 border-l border-whx-border-soft pl-1">
        <button type="button" aria-label="Substituir" title="Substituir ocorrência selecionada" className={searchActionClass} disabled={!canReplace}
          onClick={() => onReplace(false)}><Replace size={14} aria-hidden="true"/></button>
        <button type="button" aria-label="Substituir tudo" title="Substituir tudo" className={searchActionClass} disabled={!canReplaceAll}
          onClick={() => onReplace(true)}><ReplaceAll size={14} aria-hidden="true"/></button>
      </div>
    </div>
    {confirmation && <div className="flex justify-end">
      <Button tone="primary" className="!min-h-7 !px-2 !py-0 !text-xs" disabled={!canReplaceAll}
        onClick={() => onReplace(true)}>{`Confirmar ${count} substituições`}</Button>
    </div>}
  </div>
}
