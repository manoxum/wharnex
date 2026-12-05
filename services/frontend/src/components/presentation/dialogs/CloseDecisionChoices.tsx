import { useId } from 'react'
import { Icon, type IconName } from '../chrome/Icon'

type Choice<Id extends string> = { id: Id; label: string; detail: string; icon: IconName }
export function CloseDecisionChoices<Id extends string>({ label, value, choices, busy, onChange }: {
  label: string; value: Id; choices: readonly Choice<Id>[]; busy: boolean; onChange: (id: Id) => void
}) {
  const name = useId()
  return <fieldset className="m-0 grid gap-0 overflow-hidden rounded-lg border border-whx-border-soft p-0">
    <legend className="sr-only">{label}</legend>
    {choices.map(choice => <label key={choice.id} className={`flex cursor-pointer items-center gap-2 border-b border-whx-border-soft px-2.5 py-2 last:border-b-0 ${value === choice.id ? 'bg-whx-accent-soft' : 'hover:bg-whx-hover'} ${busy ? 'pointer-events-none opacity-50' : ''}`}>
      <input type="radio" name={name} aria-label={choice.label} checked={value === choice.id} disabled={busy} onChange={() => onChange(choice.id)} className="!m-0 !size-3.5 !min-h-0 !min-w-0 shrink-0 !p-0 accent-whx-primary"/>
      <Icon name={choice.icon} size={15}/>
      <span className="grid min-w-0 gap-0.5"><strong className="text-whx-label font-medium leading-tight text-whx-text">{choice.label}</strong><small className="text-whx-caption leading-tight text-whx-faint">{choice.detail}</small></span>
    </label>)}
  </fieldset>
}
