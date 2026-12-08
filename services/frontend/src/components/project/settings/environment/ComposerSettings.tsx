import { translate as uiText } from '../../../../lib/workspace/localization'
import { Input } from '../../../presentation/workbench'
import { SettingsPage, SettingsRow } from '../presentation'

export function ComposerSettings({ threshold, onChange }: { threshold: number; onChange: (value: number) => void }) {
  return <SettingsPage title={uiText("Pastes e anexos")} description={uiText("Controle quando textos colados viram anexos legíveis por @see e mantenha o composer leve.")}>
    <SettingsRow label={uiText("Texto colado muito grande")} description={uiText("Acima do limite, o texto é anexado como Pasted Text em vez de ocupar o editor.")}><div className="flex flex-wrap items-center gap-3"><Input aria-label={uiText("Tamanho mínimo para transformar paste em anexo")} type="number" min={1000} max={200000} step={500} value={threshold} className="!w-36" onChange={(event) => onChange(Number(event.target.value))}/><span className="text-whx-caption text-whx-faint">{uiText("caracteres")}</span></div></SettingsRow>

  </SettingsPage>
}
