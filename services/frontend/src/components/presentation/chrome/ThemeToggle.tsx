import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { useEffect, useState } from 'react'
import {
  UI_THEME_REGISTRY,
  loadUIPreferences,
  resolveTheme,
  saveUIPreferences,
  subscribeUIPreferences,
  type ThemePreference,
  type UIPreferences,
} from '../../../lib/workspace/preferences/uiPreferences'
import { Icon } from './Icon'

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [preferences, setPreferences] = useState<UIPreferences>(() => loadUIPreferences())

  useEffect(() => subscribeUIPreferences(setPreferences), [])

  const resolved = resolveTheme(preferences.theme)
  const next = pairedTheme(preferences.theme, resolved)
  const label = formatMessage("Ativar tema {theme}", { theme: uiText(resolveTheme(next) === 'dark' ? 'escuro' : 'claro') })

  return <button
    type="button"
    className={`theme-toggle${compact ? ' compact' : ''}`}
    aria-label={label}
    title={`${label} · ${themeLabel(preferences.theme)}`}
    onClick={() => setPreferences(saveUIPreferences({ ...preferences, theme: next }))}
  >
    <Icon name={resolved === 'dark' ? 'sun' : 'moon'} size={compact ? 14 : 15}/>
    {!compact && <span>{resolved === 'dark' ? uiText("Claro") : uiText("Escuro")}</span>}
  </button>
}

export { ThemePreferenceControl } from './appearance'

function pairedTheme(theme: ThemePreference, resolved: 'light' | 'dark'): ThemePreference {
  if (theme === 'vscode-dark') return 'vscode-light'
  if (theme === 'vscode-light') return 'vscode-dark'
  if (theme === 'jetbrains-darcula') return 'jetbrains-light'
  if (theme === 'jetbrains-light') return 'jetbrains-darcula'
  return resolved === 'dark' ? 'jetbrains-light' : 'jetbrains-darcula'
}

function themeLabel(theme: ThemePreference) {
  const option = UI_THEME_REGISTRY.find((item) => item.id === theme)
  return option ? `${uiText(option.family)} ${uiText(option.label)}` : 'Tema'
}
