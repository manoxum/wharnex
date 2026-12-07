import { accountDisplayName } from '../../../lib/engine/profiles'
import { translate as uiText } from '../../../lib/workspace/localization'
import { useState } from 'react'
import { cliUsageAvailable, type CliEngine } from '../../../lib/engine'
import { accountPriorities, saveAccountPriorities, loadCliDefaultAccount, setCliDefaultAccount, useCliAccountProfiles } from '../../../lib/engine/profiles'

function BrowserDefaultAccountSelect({ engine }: { engine: CliEngine }) {
  const accounts = useCliAccountProfiles(engine)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const select = async (id: string) => {
    setBusy(true); setError('')
    try { await setCliDefaultAccount(engine, id) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível guardar a conta predefinida.') }
    finally { setBusy(false) }
  }
  return <div className="grid w-full max-w-[520px] min-w-0 gap-1 text-whx-label text-whx-soft">
    <label className="flex min-w-0 flex-wrap items-center gap-3">{uiText('Conta predefinida')}
      <select aria-label={uiText('Conta predefinida')} value={loadCliDefaultAccount(engine)} disabled={busy} onChange={(event) => void select(event.target.value)}
        className="!min-h-8 min-w-0 flex-1 rounded-lg border border-whx-border bg-whx-surface !px-3 !py-1 !text-whx-label !text-whx-text">
        {accounts.map((account) => <option key={account.id} value={account.id}>{accountDisplayName(account)}</option>)}
      </select>
    </label>
    <small className="text-whx-caption text-whx-faint">{uiText('Usada em novos chats; as conversas abertas mantêm a sua conta.')}</small>
    {error && <span role="alert" className="text-whx-danger">{error}</span>}
  </div>
}

function DesktopAccountPriorities({ engine }: { engine: CliEngine }) {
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
  return <div className="grid w-full max-w-[520px] min-w-0 gap-2 text-whx-label text-whx-soft">
    <strong>{uiText("Prioridade das contas")}</strong>
    <ol className="m-0 grid list-none gap-1 p-0">
      {ids.map((id, index) => {
        const account = accounts.find(account => account.id === id)
        const label = account ? accountDisplayName(account) : id
        return <li key={id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate">{index + 1}. {label}</span>
          <button type="button" disabled={index === 0} aria-label={`Subir prioridade de ${label}`} onClick={() => move(index, -1)}>↑</button>
          <button type="button" disabled={index === ids.length - 1} aria-label={`Descer prioridade de ${label}`} onClick={() => move(index, 1)}>↓</button>
        </li>
      })}
    </ol>
    <small className="text-whx-caption text-whx-faint">{uiText("Seleção automática com cota conhecida e pelo menos 5% semanal restante. As restantes contas continuam disponíveis para escolha manual.")}</small>
  </div>
}

export function DefaultAccountSelect({ engine }: { engine: CliEngine }) {
  return cliUsageAvailable() ? <DesktopAccountPriorities engine={engine}/> : <BrowserDefaultAccountSelect engine={engine}/>
}
