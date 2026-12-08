import { translate as uiText } from "../../../../lib/workspace/localization"
import { useEffect, useState } from 'react'
import { editorHistoryApi } from '../../../../lib/transport/http/editor-history'
import { Button, Input } from '../../../presentation/workbench'
import { SettingsGroup } from '../presentation/SettingsPage'

export function EditorHistorySettings() {
  const [loaded, setLoaded] = useState<number>()
  const [days, setDays] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void editorHistoryApi.settings().then(({ retention_days }) => {
      if (!active) return
      setDays(String(retention_days))
      setLoaded(retention_days)
    }).catch((cause: unknown) => { if (active) setError(errorMessage(cause)) })
    return () => { active = false }
  }, [])

  const value = Number(days)
  const valid = Number.isInteger(value) && value >= 1 && value <= 3650
  async function save() {
    if (!valid || saving) return
    setSaving(true)
    setSaved(false)
    setError('')
    try {
      const result = await editorHistoryApi.saveSettings(value)
      setLoaded(result.retention_days)
      setSaved(true)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return <SettingsGroup title={uiText("Histórico local do editor")} description={uiText("O Wharnex guarda versões locais dos ficheiros a cada alteração gravada. Versões mais antigas que o prazo escolhido são removidas na limpeza automática.")}>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <label className="grid gap-1 text-whx-label">{uiText("Dias de retenção")}<Input className="!w-28" type="number" min={1} max={3650} step={1} required
          value={days} disabled={loaded === undefined || saving} onChange={(event) => { setDays(event.target.value); setSaved(false) }}/>
      </label>
      <Button type="submit" disabled={!valid || saving || value === loaded || loaded === undefined}>{uiText(saving ? 'A guardar…' : 'Guardar retenção')}</Button>
    </form>
    {saved && <p role="status" className="text-whx-caption text-whx-soft">{uiText("Retenção do histórico local guardada.")}</p>}
    {error && <p role="alert" className="text-whx-caption text-whx-danger">{error}</p>}
  </SettingsGroup>
}

function errorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Não foi possível carregar as definições do histórico local.'
}
