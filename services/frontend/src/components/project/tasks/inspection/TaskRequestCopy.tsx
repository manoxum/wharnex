import { useState } from 'react'
import { Button } from '../../../presentation/workbench'
import { translate as uiText } from '../../../../lib/workspace/localization'

export function TaskRequestCopy({ description }: { description: string }) {
  const [expanded, setExpanded] = useState(false)
  if (!description) return null
  const long = description.length > 480
  return <section className="border-b border-whx-border-soft p-5">
    <h3 className="!m-0 !mb-3 !text-whx-label !font-semibold !text-whx-text">{uiText('Solicitação')}</h3>
    <p className="!m-0 whitespace-pre-wrap break-words !text-whx-label !leading-relaxed !text-whx-soft">{long && !expanded ? `${description.slice(0, 480)}…` : description}</p>
    {long && <Button tone="quiet" className="!mt-3 !px-0" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{uiText(expanded ? 'Recolher solicitação' : 'Ver solicitação completa')}</Button>}
  </section>
}
