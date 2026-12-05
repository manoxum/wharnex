import { translate as uiText } from '../../../../lib/workspace/localization'
import { Icon } from '../../../presentation/chrome/Icon'
import { closeChoices, type DesktopCloseChoice } from './closeChoices'
export function CloseWindowChoices({ value, busy, onChange }: { value: DesktopCloseChoice; busy: boolean; onChange: (value: DesktopCloseChoice) => void }) {
  return <fieldset className="m-0 grid gap-1.5 border-0 p-0"><legend className="sr-only">When closing Wharnex</legend>{closeChoices.map(choice => <label key={choice.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 ${choice.id === value ? 'border-whx-primary/35 bg-whx-primary/5' : 'border-whx-border-soft hover:bg-whx-hover'}`}>
    <input type="radio" name="wharnex-close-action" className="accent-whx-primary" aria-label={uiText(choice.label)} checked={value === choice.id} disabled={busy} onChange={() => onChange(choice.id)}/>
    <span className="text-whx-faint"><Icon name={choice.icon} size={17}/></span><span className="grid min-w-0 gap-0.5"><strong className="text-whx-label font-medium text-whx-text">{uiText(choice.label)}</strong><small className="text-whx-caption leading-relaxed text-whx-faint">{choice.detail}</small></span>
  </label>)}</fieldset>
}
