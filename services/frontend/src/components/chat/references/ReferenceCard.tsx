import { canonicalDirective, directiveChipLabel, directiveKindLabel, type ComposerDirective } from '../../../lib/chat/composer/composerDirectives'
import { translate as uiText } from '../../../lib/workspace/localization'
import { Icon } from '../../presentation/chrome/Icon'
import { referenceCardClass, referenceOpenClass, referenceTone } from './appearance'
function icon(kind: ComposerDirective['kind']): Parameters<typeof Icon>[0]['name'] {
  return kind==='ref'?'workspace':kind==='attach'?'folder':kind==='todo'?'check':kind==='see'?'link':kind==='chat'?'history':kind==='lib'?'archive':'file'
}
export function ReferenceCard({ directive, onOpen, onRemove }: {directive:ComposerDirective;onOpen:()=>void;onRemove:()=>void}) {
  const label=directiveChipLabel(directive)
  return <span className={`composer-reference-thumbnail ${directive.kind} group/reference ${referenceCardClass}`} title={canonicalDirective(directive)}>
    <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-0.5 ${directive.kind==='ref'?'bg-whx-info':'bg-whx-primary'}`}/>
    <button type="button" onClick={onOpen} aria-label={`Visualizar referência @${directive.kind} ${label}`} className={referenceOpenClass}>
      <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-md ${referenceTone(directive.kind)}`}><Icon name={icon(directive.kind)} size={15}/></span>
      <span className="grid min-w-0 max-w-[14ch] gap-0.5"><small className="truncate text-[10px] leading-3 text-whx-faint">{uiText(directiveKindLabel(directive.kind))}</small><strong className="truncate text-whx-caption font-medium" title={label}>{label}</strong></span>
    </button>
    <button type="button" aria-label={`Remover referência @${directive.kind} ${label}`} title={uiText('Remover')} onClick={onRemove} className="grid size-6 shrink-0 place-items-center rounded-md border-0 bg-transparent p-0 text-whx-faint hover:bg-whx-danger/10 hover:text-whx-danger focus-visible:outline-whx-focus"><Icon name="close" size={12}/></button>
  </span>
}
