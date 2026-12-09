import { useSyncExternalStore, type CSSProperties } from 'react'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { UI_ACCENT_REGISTRY, type UIAccent, type UIPreferences } from '../../../../lib/workspace/preferences/uiPreferences'
import { currentSystemAccent, subscribeSystemAccent } from '../../../../lib/workspace/preferences/systemAccent'
import { Icon } from '../../../presentation/chrome/Icon'

const accentButton = '!min-w-0 !rounded-md !border !border-transparent !shadow-none transition-colors motion-reduce:transition-none focus-visible:!outline-2 focus-visible:!outline-whx-focus !bg-transparent hover:!bg-whx-hover aria-pressed:!border-whx-accent aria-pressed:!bg-whx-accent/8'
export function AccentChoices({ preferences, onChange }: { preferences: Pick<UIPreferences, 'accent'>; onChange: (accent: UIAccent) => void }) {
  const systemAccent = useSyncExternalStore(subscribeSystemAccent, currentSystemAccent)
  const selected = preferences.accent === 'brand'
  return <fieldset className="m-0 min-w-0 border-0 p-0">
    <legend className="mb-0.5 p-0 text-whx-label font-medium leading-tight text-whx-soft">{uiText('Cor de destaque')}</legend>
    <div className="grid gap-0.5 rounded-lg border border-whx-border-soft bg-whx-surface p-0.5">
      <button type="button" aria-label={`${uiText('Destaque')}: ${uiText('Sistema')}`} aria-pressed={selected} onClick={() => onChange('brand')}
        className={`${accentButton} !flex !w-full !items-center !gap-2 !px-1.5 !py-0.5 !text-left`}>
        <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-md bg-[var(--system-accent,var(--theme-accent))] text-[var(--system-accent-foreground,var(--theme-on-primary))]"><Icon name="monitor" size={13}/></span>
        <span className="min-w-0 flex-1">
          <strong className="block text-whx-label font-medium leading-tight text-whx-text">{uiText('Sistema')}</strong>
          <small className="block text-whx-caption leading-tight text-whx-soft">{uiText(systemAccent ? 'Usa a cor de destaque do sistema operativo.' : 'Sem cor do sistema disponível; usa a cor do tema.')}</small>
        </span>
        {selected && <span className="shrink-0 text-whx-accent" aria-hidden="true"><Icon name="check" size={14}/></span>}
      </button>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,calc(41px*var(--ui-font-scale))),1fr))] gap-0.5 border-t border-whx-border-soft pt-0.5">
        {UI_ACCENT_REGISTRY.filter(item => item.id !== 'brand').map(item => <button key={item.id} type="button" aria-label={`${uiText('Destaque')}: ${uiText(item.label)}`} aria-pressed={preferences.accent === item.id} onClick={() => onChange(item.id)}
          className={`${accentButton} !flex !min-h-9 !flex-col !items-center !justify-center !gap-0.5 !px-0.5 !py-0.5`}>
          <span aria-hidden="true" className="grid size-4 place-items-center rounded-full bg-[var(--swatch)] text-black supports-[color:contrast-color(red)]:text-[color:contrast-color(var(--swatch))]" style={{ '--swatch': `var(--theme-accent-${item.id})` } as CSSProperties}>{preferences.accent === item.id && <Icon name="check" size={11}/>}</span>
          <span className="max-w-full break-words text-whx-caption leading-tight text-whx-text">{uiText(item.label)}</span>
        </button>)}
      </div>
    </div>
  </fieldset>
}
