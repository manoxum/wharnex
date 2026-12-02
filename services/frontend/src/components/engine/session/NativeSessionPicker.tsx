import { useEffect, useRef, useState } from 'react'
import { desktopBridge } from '../../../lib/desktop/bridge/desktop'
import type { CliEngine } from '../../../lib/engine'
import { Button } from '../../presentation/workbench/controls'
import type { NativeSessionMetadata } from './useNativeSessionMetadata'

export function NativeSessionPicker({ engine, accountId, projectPath, onSelect }: {
  engine: CliEngine; accountId: string; projectPath: string; onSelect: (session: NativeSessionMetadata) => void
}) {
  const [sessions, setSessions] = useState<NativeSessionMetadata[]>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const owner = useRef(0)
  useEffect(() => () => { owner.current++ }, [engine, accountId, projectPath])
  const load = async () => {
    if (loading) return
    const version = ++owner.current
    setLoading(true); setError('')
    try {
      const read = desktopBridge()?.cliUsage?.nativeSessions
      if (!read) throw new Error('Atualize o Wharnex Desktop para selecionar a sessão nativa.')
      const found = await read({ engine, accountId, projectPath })
      if (version === owner.current) setSessions(found)
    } catch (reason) { if (version === owner.current) setError(reason instanceof Error ? reason.message : 'Não foi possível listar as sessões.') }
    finally { if (version === owner.current) setLoading(false) }
  }
  return <div className="flex min-w-0 flex-wrap items-center gap-2">
    <Button disabled={loading} onClick={() => void load()}>Escolher sessão guardada</Button>
    {sessions && <select aria-label="Conversa Codex a recuperar" defaultValue="" className="min-w-0 max-w-full rounded-md border border-whx-border bg-whx-surface p-1 text-whx-text"
      onChange={(event) => { const selected = sessions.find(({ session_id }) => session_id === event.target.value); if (selected) onSelect(selected) }}>
      <option value="" disabled>{sessions.length ? 'Selecione a conversa deste projeto' : 'Nenhuma sessão encontrada nesta conta e projeto'}</option>
      {sessions.map((item) => <option key={item.session_id} value={item.session_id}>{item.title || 'Conversa sem nome'} · {item.session_id.slice(0, 8)}</option>)}
    </select>}
    {error && <span role="alert">{error}</span>}
  </div>
}
