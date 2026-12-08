import { translate as uiText } from '../../../../lib/workspace/localization'
import { Input } from '../../../presentation/workbench'
import { SettingsRow } from '../presentation'

export function TunnelIdentity({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <SettingsRow label="Nome desta instância Wharnex" description="É apresentado na landing page e no QR de descoberta. Não use dados sensíveis.">
    <Input aria-label={uiText('Nome desta instância Wharnex')} value={value} maxLength={80} placeholder={uiText('Ex.: Oficina da Ana')} onChange={event => onChange(event.target.value)} className="!w-full"/>
  </SettingsRow>
}
