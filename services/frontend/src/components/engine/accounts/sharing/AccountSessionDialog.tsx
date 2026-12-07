import { translate as uiText, formatMessage } from '../../../../lib/workspace/localization'
import { useRef, useState } from 'react'
import type { CliAccountProfile, CliEngine } from '../../../../lib/engine'
import { exportCliAccountSession, importCliAccountSession } from '../../../../lib/engine'
import { ConfirmationDialog } from '../../../presentation/dialogs/ConfirmationDialog'

const inputClass = '!h-10 !w-full !rounded-md !border !border-whx-border !bg-whx-bg !px-3 !text-whx-label !text-whx-text'
export function AccountSessionDialog({ engine, account, onImported, onClose }: {
  engine: CliEngine; account?: CliAccountProfile; onImported: (id: string, label: string) => void | Promise<void>; onClose: () => void
}) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [name, setName] = useState(() => uiText('Conta importada'))
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const exporting = Boolean(account)
  const run = async () => {
    if (running.current) return
    setError('')
    if ([...password].length < 12 || new TextEncoder().encode(password).length > 1024) { setError(uiText('Use uma palavra-passe de pelo menos 12 caracteres e até 1024 bytes.')); return }
    if (exporting && password !== confirmation) { setError(uiText('As palavras-passe não coincidem.')); return }
    const label = name.trim()
    if (!exporting && (!label || label.length > 80 || [...label].some((character) => character.charCodeAt(0) < 32))) { setError(uiText('Escolha um nome válido com até 80 caracteres.')); return }
    running.current = true
    setBusy(true)
    try {
      if (account) {
        const saved = await exportCliAccountSession(engine, account.id, password)
        if (!saved.cancelled) { setPassword(''); setConfirmation(''); setResult(formatMessage('Sessão exportada para {filename}. Partilhe a palavra-passe por outro meio.', { filename: saved.filename || uiText('ficheiro cifrado') })) }
      } else {
        const imported = await importCliAccountSession(engine, password)
        if (!imported.cancelled && imported.accountId) { setPassword(''); await onImported(imported.accountId, label); onClose() }
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : uiText('Não foi possível transferir a sessão da conta.')) }
    finally { running.current = false; setBusy(false) }
  }
  return <ConfirmationDialog title={exporting ? uiText('Exportar sessão da conta') : uiText('Importar sessão da conta')} icon="download" busy={busy} error={error}
    description={exporting
      ? formatMessage('Partilha definitiva do acesso de {name}. O ficheiro é cifrado; quem tiver o ficheiro e a palavra-passe poderá usar a conta. Não inclui conversas, hooks ou configurações.', { name: account?.label || '' })
      : formatMessage('Importe um ficheiro .whxa de {engine}. Será criado um perfil novo; nenhuma conta existente será substituída.', { engine: engine === 'codex' ? 'Codex' : 'Claude' })}
    onCancel={onClose} actions={result ? [{ label: uiText('Fechar'), run: onClose }] : [{ label: uiText('Cancelar'), run: onClose }, { label: exporting ? uiText('Exportar ficheiro') : uiText('Escolher ficheiro e importar'), tone: 'primary', icon: 'download', run: () => void run() }]}>
    {result ? <p role="status" className="text-whx-label text-whx-soft">{result}</p> : <form onSubmit={(event) => { event.preventDefault(); void run() }} className="grid gap-3">
      {!exporting && <label className="grid gap-1 text-whx-label text-whx-soft">{uiText("Nome da conta")}<input className={inputClass} value={name} maxLength={80} onChange={(event) => setName(event.target.value)}/></label>}
      <label className="grid gap-1 text-whx-label text-whx-soft">{uiText("Palavra-passe do ficheiro")}<input type="password" autoComplete="off" className={inputClass} value={password} maxLength={256} onChange={(event) => setPassword(event.target.value)} disabled={busy}/></label>
      {exporting && <label className="grid gap-1 text-whx-label text-whx-soft">{uiText("Confirmar palavra-passe")}<input type="password" autoComplete="off" className={inputClass} value={confirmation} maxLength={256} onChange={(event) => setConfirmation(event.target.value)} disabled={busy}/></label>}
      <small className="text-whx-caption leading-relaxed text-whx-faint">{uiText("Esta palavra-passe protege o ficheiro; não é a palavra-passe do fornecedor. A partilha definitiva não impõe prazo nem limite de tokens.")}</small>
    </form>}
  </ConfirmationDialog>
}
