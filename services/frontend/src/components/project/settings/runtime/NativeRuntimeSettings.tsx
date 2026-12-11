import { useEffect, useState } from 'react'
import { NATIVE_RUNTIME_CHANGED, type NativeConfiguration, type NativeStatus } from '../../../../lib/desktop/native-runtime'
import { translate as t } from '../../../../lib/workspace/localization'
import { Button, Input, Select } from '../../../presentation/workbench'
import { SettingsGroup, SettingsRow } from '../presentation'

export function NativeRuntimeSettings() {
  const bridge = window.wharnessDesktop?.nativeRuntime
  const [status, setStatus] = useState<NativeStatus>()
  const [value, setValue] = useState<NativeConfiguration>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    let alive = true
    void bridge?.status().then(result => {
      if (alive) { setStatus(result); setValue(result.configuration) }
    }).catch(() => { if (alive) setError(t('Não foi possível verificar o runtime nativo.')) })
    return () => { alive = false }
  }, [bridge])
  if (!bridge || status?.supported === false) return null
  const change = (patch: Partial<NativeConfiguration>) => { if (value) { setValue({ ...value, ...patch }); setSaved(false) } }
  async function diagnose() {
    if (!bridge || !value) return
    setBusy(true); setError('')
    try { setStatus(await bridge.status(value)) }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }
  async function save() {
    if (!bridge || !value) return
    setBusy(true); setError('')
    try { await bridge.save(value); setSaved(true) }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }
  async function restart() {
    if (!bridge) return
    setBusy(true); setError('')
    try {
      await bridge.restart()
      setSaved(false)
      window.dispatchEvent(new Event(NATIVE_RUNTIME_CHANGED))
      setStatus(await bridge.status())
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }
  return <SettingsGroup title={t('Runtime nativo')} description={t('Configure o terminal e a ligação opcional ao Docker neste computador.')}>
    {error && <p role="alert" className="m-0 text-whx-danger">{error}</p>}
    {!value ? <p role="status">{t('A verificar configuração…')}</p> : <>
      <p role="status" className="m-0 text-whx-caption text-whx-soft">
        {t('Terminal')}{' · '}{status?.terminal?.available ? status.terminal.backend : t('Git Bash não encontrado')}
        {' · Codex '}{t(status?.codex?.installed ? 'Disponível' : 'Não encontrado')}
        {' · Claude '}{t(status?.claude?.installed ? 'Disponível' : 'Não encontrado')}
        {' · Docker '}{t(status?.docker?.available ? 'Ligado' : status?.docker?.installed ? 'Daemon indisponível' : 'Não instalado')}
      </p>
      <SettingsRow label={t('Git Bash (Windows)')} description={t('Instale Git for Windows ou indique bash.exe. Vazio usa a deteção automática.')}>
        <Input aria-label={t('Executável Git Bash')} value={value.terminalShell} placeholder={status?.terminal?.shell || 'C:\\Program Files\\Git\\bin\\bash.exe'} onChange={event => change({ terminalShell:event.target.value })}/>
      </SettingsRow>
      <SettingsRow label={t('Pasta adicional de ferramentas')} description={t('Pasta de codex.cmd, claude.exe ou docker.exe. As pastas habituais são detetadas automaticamente.')}>
        <Input aria-label={t('Pasta adicional de ferramentas')} value={value.toolsDirectory} onChange={event => change({ toolsDirectory:event.target.value })}/>
      </SettingsRow>
      <label className="flex items-center gap-2 text-whx-label"><input type="checkbox" checked={value.dockerEnabled} onChange={event => change({ dockerEnabled:event.target.checked })}/>{t('Ativar integração Docker')}</label>
      <SettingsRow label={t('Contexto Docker')} description={t('Use o contexto do Docker Desktop ou um endereço local explícito.')}>
        <Select aria-label={t('Contexto Docker')} value={value.dockerContext} onChange={event => change({ dockerContext:event.target.value,dockerHost:'' })}>
          <option value="">{t('Predefinição do Docker')}</option>
          {[...new Set([...(status?.contexts || []),value.dockerContext])].filter(Boolean).map(context => <option key={context}>{context}</option>)}
        </Select>
      </SettingsRow>
      <SettingsRow label="DOCKER_HOST" description={t('Opcional. No Windows pode usar npipe:////./pipe/docker_engine.')}>
        <Input aria-label="DOCKER_HOST" value={value.dockerHost} onChange={event => change({ dockerHost:event.target.value,dockerContext:'' })}/>
      </SettingsRow>
      <SettingsRow label={t('Imagem do runner')} description={t('A imagem precisa de existir no daemon selecionado para a execução Protected.')}>
        <Input aria-label={t('Imagem do runner')} value={value.runnerImage} onChange={event => change({ runnerImage:event.target.value })}/>
      </SettingsRow>
      <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void diagnose()}>{t('Testar ligação')}</Button><Button disabled={busy} onClick={() => void save()}>{t('Guardar configuração nativa')}</Button></div>
      {saved && <div className="grid gap-2 border-t border-whx-border-soft pt-3">
        <p role="status" className="m-0 text-whx-caption">{t('Configuração guardada. Reiniciar os serviços fecha os terminais ativos. As conversas nativas podem ser retomadas depois.')}</p>
        <Button disabled={busy} onClick={() => void restart()}>{t('Aplicar e reiniciar serviços')}</Button>
      </div>}
    </>}
  </SettingsGroup>
}
