import { translate as uiText } from '../../../lib/workspace/localization'
import { useEffect, useRef, useState } from 'react'
import { ConfirmationDialog } from '../../presentation/dialogs/ConfirmationDialog'

export function AccountNameDialog({ initial, onSave, onClose }: { initial?: string; onSave: (name: string) => void | Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(initial || '')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { input.current?.focus(); input.current?.select() })
    return () => window.cancelAnimationFrame(frame)
  }, [])
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const save = async () => { if (saving.current) return; saving.current = true; setBusy(true); try { await onSave(name) } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) } finally { saving.current = false; setBusy(false) } }
  return <ConfirmationDialog title={initial === undefined ? uiText('Adicionar conta') : uiText('Editar conta')} icon={initial === undefined ? 'plus' : 'edit'}
    description={uiText("Escolha o nome apresentado para este perfil. O login e as credenciais são geridos pela própria CLI.")}
    error={error} busy={busy} onCancel={onClose} actions={[{ label: uiText('Cancelar'), run: onClose }, { label: initial === undefined ? uiText('Adicionar') : uiText('Guardar'), icon: 'check', tone: 'primary', run: () => void save() }]}>
    <form onSubmit={(event) => { event.preventDefault(); void save() }} className="grid gap-2">
      <label htmlFor="cli-profile-name" className="text-whx-label text-whx-soft">{uiText("Nome da conta")}</label>
      <input ref={input} id="cli-profile-name" placeholder={uiText("Nome da conta")} value={name} maxLength={80} onChange={(event) => { setName(event.target.value); setError('') }}
        className="!h-10 !w-full !box-border !rounded-lg !border !border-whx-border !bg-whx-bg !px-3 !text-whx-label !text-whx-text"/>
    </form>
  </ConfirmationDialog>
}
