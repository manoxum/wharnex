import { NativeRuntimeSettings } from '../runtime'
import { useEffect, useState } from 'react'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { loadProjectOpeningPreference, saveProjectOpeningPreference, subscribeProjectOpeningPreference, type ProjectOpeningPreference } from '../../../../lib/workspace/preferences/projectOpening'
import { Button, Input, Select } from '../../../presentation/workbench'
import { SettingsGroup, SettingsPage, SettingsRow } from '../presentation'

export function WorkspaceSettings({ directory, onDirectory, canBrowse, onBrowse, onSave, onClear }: {
  directory: string; onDirectory: (directory: string) => void; canBrowse: boolean
  onBrowse: () => void; onSave: () => void; onClear: () => void
}) {
  const [openingPreference, setOpeningPreference] = useState<ProjectOpeningPreference>(() => loadProjectOpeningPreference())
  useEffect(() => subscribeProjectOpeningPreference(setOpeningPreference), [])

  function changeOpeningPreference(value: ProjectOpeningPreference) {
    setOpeningPreference(saveProjectOpeningPreference(value))
  }

  return <SettingsPage title={uiText("Workspace padrão")} description={uiText("Define a pasta inicial usada pelos seletores de abrir, criar e clonar projetos na página inicial.")}>
    <SettingsRow label={uiText("Pasta de trabalho")} description={uiText("O caminho fica apenas neste dispositivo e pode ser alterado a qualquer momento.")}><div className="flex flex-wrap gap-3"><Input aria-label={uiText("Workspace padrão")} value={directory} onChange={(event) => onDirectory(event.target.value)} placeholder="/home/utilizador/workspace" spellCheck={false} className="!min-w-0 !flex-1"/><Button icon="folder" disabled={!canBrowse} onClick={onBrowse}>{uiText("Procurar")}</Button></div></SettingsRow>
    <div className="flex flex-wrap justify-end gap-2"><Button icon="save" tone="primary" onClick={onSave}>{uiText("Guardar workspace")}</Button>{directory && <Button onClick={onClear}>{uiText("Usar seleção automática")}</Button>}</div>

    <SettingsGroup title={uiText("Abertura de projetos")} description={uiText("Escolha o comportamento predefinido ao abrir um projeto quando já existe um projeto nesta janela.")}>
      <SettingsRow label={uiText("Comportamento ao abrir projetos")} description={uiText("A predefinição fica neste dispositivo e pode ser alterada a qualquer momento.")}>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label={uiText("Comportamento ao abrir projetos")} value={openingPreference} onChange={(event) => changeOpeningPreference(event.target.value as ProjectOpeningPreference)} className="!min-w-52">
            <option value="ask">{uiText("Perguntar sempre")}</option>
            <option value="replace">{uiText("Substituir a janela atual")}</option>
            <option value="new-window">{uiText("Abrir numa nova janela")}</option>
          </Select>
          {openingPreference !== 'ask' && <Button icon="refresh" onClick={() => changeOpeningPreference('ask')}>{uiText("Repor pergunta sempre")}</Button>}
        </div>
      </SettingsRow>
    </SettingsGroup>
    <NativeRuntimeSettings/>
  </SettingsPage>
}
