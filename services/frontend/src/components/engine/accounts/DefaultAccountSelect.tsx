import { useState } from 'react'
import type { CliEngine } from '../../../lib/engine'
import { loadCliDefaultAccount, setCliDefaultAccount, useCliAccountProfiles } from '../../../lib/engine/profiles'

export function DefaultAccountSelect({ engine }: { engine: CliEngine }) {
  const accounts = useCliAccountProfiles(engine)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const select = async (id: string) => {
    setBusy(true); setError('')
    try { await setCliDefaultAccount(engine, id) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível guardar a conta predefinida.') }
    finally { setBusy(false) }
  }
  return <div className="grid min-w-0 gap-1.5 text-whx-caption text-whx-soft">
    <label className="flex min-w-0 items-center gap-2">Conta predefinida
      <select aria-label="Conta predefinida" value={loadCliDefaultAccount(engine)} disabled={busy} onChange={(event) => void select(event.target.value)}
        className="min-w-0 flex-1 rounded-md border border-whx-border bg-whx-surface px-2 py-1 text-whx-text">
        {accounts.map((account) => <option key={account.id} value={account.id}>{account.label}</option>)}
      </select>
    </label>
    <small className="text-whx-faint">Usada em novos chats; as conversas abertas mantêm a sua conta.</small>
    {error && <span role="alert" className="text-whx-danger">{error}</span>}
  </div>
}
