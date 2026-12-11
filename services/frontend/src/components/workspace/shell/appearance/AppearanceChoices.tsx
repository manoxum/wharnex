import { translate as uiText } from '../../../../lib/workspace/localization'
import {
  UI_THEME_REGISTRY,
  type ContentSchemePreference,
  type ThemePreference,
  type UIPreferences,
} from '../../../../lib/workspace/preferences/uiPreferences'
import { Select } from '../../../presentation/workbench'
import { AccentChoices } from './AccentChoices'

const field = 'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-whx-label font-medium leading-tight'
const fieldLabel = 'basis-[calc(55px*var(--ui-font-scale))] text-whx-soft'
const fieldSelect = 'grow basis-[min(100%,calc(115px*var(--ui-font-scale)))]'

export function AppearanceChoices({ preferences, onChange }: { preferences: UIPreferences; onChange: (value: Partial<UIPreferences>) => void }) {
  return <div className="grid min-w-0 gap-2.5 px-0.5">
    <label className={field}><span className={fieldLabel}>{uiText('Tema')}</span>
      <Select aria-label={uiText("Tema da interface")} className={fieldSelect} value={preferences.theme}
        onChange={event => onChange({ theme: event.target.value as ThemePreference })}>
        {UI_THEME_REGISTRY.map(theme => <option key={theme.id} value={theme.id}>
          {uiText(theme.family)} · {uiText(theme.label)}{theme.id === 'original' ? ` · ${uiText('Sistema')}` : ''}
        </option>)}
      </Select>
    </label>
    <AccentChoices preferences={preferences} onChange={accent => onChange({ accent })}/>
    <label className={field}><span className={fieldLabel}>{uiText('Conteúdo')}</span>
      <Select aria-label={uiText('Esquema do conteúdo')} className={fieldSelect} value={preferences.contentScheme}
        onChange={event => onChange({ contentScheme: event.target.value as ContentSchemePreference })}>
        <option value="follow-ui">{uiText('Seguir interface')}</option>
        <option value="original">Original</option>
        <option value="dark">{uiText('Escuro')}</option>
        <option value="light">{uiText('Claro')}</option>
        <option value="high-contrast">{uiText('Alto contraste')}</option>
      </Select>
    </label>
  </div>
}
