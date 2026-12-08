import { UI_THEME_REGISTRY, type ThemePreference } from '../../../../lib/workspace/preferences/uiPreferences'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { Icon } from '../Icon'

export function ThemePreferenceControl({ value, onChange, compact = false }: { value: ThemePreference; onChange: (theme: ThemePreference) => void; compact?: boolean }) {
  return <div className={`grid ${compact ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-2' : 'grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] gap-3'}`} role="radiogroup" aria-label={uiText('Tema da interface')}>
    {UI_THEME_REGISTRY.map((option) => <button key={option.id} type="button" role="radio" aria-checked={value === option.id} aria-label={`${uiText(option.family)} ${uiText(option.label)}`} onClick={() => onChange(option.id)}
      className={`!grid !min-w-0 ${compact ? '!gap-2 !p-2' : '!gap-3 !p-3'} !rounded-md !border !border-solid !text-left !shadow-none transition-colors focus-visible:!outline-2 focus-visible:!outline-whx-focus ${value === option.id ? '!border-whx-accent !bg-whx-accent-soft' : '!border-whx-border !bg-whx-surface hover:!bg-whx-hover'}`}>
      <span className="flex min-w-0 items-center justify-between gap-2"><span className="grid gap-1"><span className="text-whx-caption text-whx-faint">{uiText(option.family)}</span><strong className="text-whx-label font-semibold text-whx-text">{uiText(option.label)}</strong></span><span className={`grid size-4 shrink-0 place-items-center rounded-full border ${value === option.id ? 'border-whx-accent bg-whx-accent text-whx-bg' : 'border-whx-faint'}`} aria-hidden="true">{value === option.id && <Icon name="check" size={10}/>}</span></span>
      <MiniWorkbench theme={option.id} compact={compact}/>
    </button>)}
  </div>
}

function MiniWorkbench({ theme, compact }: { theme: ThemePreference; compact: boolean }) {
  return <span aria-hidden="true" className={`theme-preview-${theme} grid ${compact ? 'h-8' : 'h-20'} min-w-0 grid-cols-[20%_1fr] grid-rows-[12px_1fr] overflow-hidden rounded-md border border-whx-border-soft`}>
    <span className="col-span-2 flex items-center gap-1 border-b border-whx-border-soft bg-whx-elevated/60 px-2"><i className="size-1 rounded-full bg-whx-accent"/><i className="size-1 rounded-full bg-whx-faint/40"/><i className="size-1 rounded-full bg-whx-faint/40"/></span>
    <span className="grid content-start gap-2 border-r border-whx-border-soft bg-whx-side/60 p-2"><i className="h-1 rounded-sm bg-whx-accent/60"/><i className="h-1 rounded-sm bg-whx-faint/30"/><i className="h-1 rounded-sm bg-whx-faint/30"/></span>
    <span className="grid content-start gap-2 p-3"><i className="h-1.5 w-3/4 rounded-sm bg-whx-faint/50"/><i className="h-1 w-full rounded-sm bg-whx-faint/25"/><i className="h-1 w-2/3 rounded-sm bg-whx-faint/25"/><i className="mt-1 h-3 w-1/3 rounded-sm bg-whx-primary/70"/></span>
  </span>
}
