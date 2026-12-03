import { useState } from 'react'
import type { CliEngine } from '../../../lib/engine'
import { accountPriorities, saveAccountPriorities, useCliAccountProfiles } from '../../../lib/engine/profiles'

export function DefaultAccountSelect({ engine }: { engine: CliEngine }) {
  const accounts = useCliAccountProfiles(engine)
  const [, refresh] = useState(0)
  const ids = accountPriorities(engine)
  const move = (index: number, offset: number) => {
    const next = [...ids]
    const moved = next[index]
    next[index] = next[index + offset]
    next[index + offset] = moved
    saveAccountPriorities(engine, next)
    refresh((value) => value + 1)
  }
  return <div className="grid gap-2 text-whx-caption text-whx-soft">
    <strong>Prioridade das contas</strong>
    <ol className="m-0 grid list-none gap-1 p-0">
      {ids.map((id, index) => <li key={id} className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate">{index + 1}. {accounts.find((account) => account.id === id)?.label}</span>
        <button type="button" disabled={index === 0} aria-label={`Subir prioridade de ${accounts.find((account) => account.id === id)?.label}`} onClick={() => move(index, -1)}>↑</button>
        <button type="button" disabled={index === ids.length - 1} aria-label={`Descer prioridade de ${accounts.find((account) => account.id === id)?.label}`} onClick={() => move(index, 1)}>↓</button>
      </li>)}
    </ol>
    <small>Seleção automática com cota conhecida e pelo menos 5% semanal restante. As restantes contas continuam disponíveis para escolha manual.</small>
  </div>
}
