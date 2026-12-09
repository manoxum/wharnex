import { useId, useSyncExternalStore, type CSSProperties } from 'react'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { UI_ACCENT_REGISTRY, type UIAccent, type UIPreferences } from '../../../../lib/workspace/preferences/uiPreferences'
import { currentSystemAccent, subscribeSystemAccent } from '../../../../lib/workspace/preferences/systemAccent'
import { Icon } from '../../../presentation/chrome/Icon'

const accentButton = '!grid !size-[calc(28px*var(--ui-font-scale))] !min-w-0 !justify-self-center !place-items-center !rounded-full !border !border-transparent !p-0 !shadow-none transition-colors motion-reduce:transition-none focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-whx-focus !bg-transparent hover:!bg-whx-hover'

export function AccentChoices({ preferences, onChange }: { preferences: Pick<UIPreferences, 'accent'>; onChange: (accent: UIAccent) => void }) {
  const systemAccent = useSyncExternalStore(subscribeSystemAccent, currentSystemAccent)
  const helpId = useId()
  const systemHelp = uiText(systemAccent ? 'Usa a cor de destaque do sistema operativo.' : 'Sem cor do sistema disponível; usa a cor do tema.')
  const current = UI_ACCENT_REGISTRY.find(item => item.id === preferences.accent)
  return <fieldset className="m-0 min-w-0 border-0 p-0">
    <legend className="mb-1 w-full p-0 text-whx-label font-medium leading-tight text-whx-soft">
      <span className="flex items-baseline justify-between gap-2">
        <span>{uiText('Cor de destaque')}</span>
        <span aria-hidden="true" className="max-w-[45%] truncate text-whx-caption font-normal text-whx-faint">
          {uiText(current?.id === 'brand' ? 'Sistema' : current?.label || '')}
        </span>
      </span>
    </legend>
    <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,calc(28px*var(--ui-font-scale))),1fr))] items-center gap-1 rounded-lg bg-whx-surface px-1 py-1">
      {UI_ACCENT_REGISTRY.map(item => {
        const system = item.id === 'brand'
        const label = uiText(system ? 'Sistema' : item.label)
        const selected = preferences.accent === item.id
        return <button key={item.id} type="button" aria-label={`${uiText('Destaque')}: ${label}`} aria-pressed={preferences.accent === item.id}
          aria-describedby={system ? helpId : undefined} title={system ? `${label} · ${systemHelp}` : label} onClick={() => onChange(item.id)}
          className={`${accentButton} ${preferences.accent === item.id ? '!border-whx-accent ring-1 ring-whx-accent !bg-whx-accent/8' : ''}`}>
          <span aria-hidden="true" className="grid size-[calc(18px*var(--ui-font-scale))] place-items-center rounded-full bg-[var(--swatch)] text-[var(--theme-on-primary)]"
            style={{ '--swatch': system ? 'var(--system-accent,var(--theme-accent))' : `var(--theme-accent-${item.id})` } as CSSProperties}>
            {system ? <Icon name="monitor" size={12}/> : selected ? <Icon name="check" size={12}/> : null}
          </span>
        </button>
      })}
    </div>
    <span id={helpId} className="sr-only">{systemHelp}</span>
  </fieldset>
}
