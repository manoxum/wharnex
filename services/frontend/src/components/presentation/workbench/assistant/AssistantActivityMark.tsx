import { useContext } from 'react'
import { useCliActivity } from '../../../../lib/engine/activity'
import { useCliWork } from '../../../../lib/engine/work'
import { translate } from '../../../../lib/workspace/localization'
import { Icon } from '../../chrome/Icon'
import { AssistantActivityContext, type AssistantActivitySource } from './assistantActivity'

export function AssistantActivityMark() {
  const source = useContext(AssistantActivityContext)
  if (!source) return null
  return source.cli
    ? <CliActivityMark scope={source.cli}/>
    : <ActivityMark working={source.working} completed={source.completed}/>
}

function CliActivityMark({ scope }: { scope: NonNullable<AssistantActivitySource['cli']> }) {
  const live = useCliActivity(scope.chatId)
  const work = useCliWork(scope)
  const working = live === 'working' || (work.state === 'working' && (work.source === 'operator' || live === 'unknown'))
  return <ActivityMark working={!scope.paused && working} completed={work.state === 'idle' && work.native?.completed}/>
}

function ActivityMark({ working, completed }: { working: boolean; completed?: boolean }) {
  if (!working && !completed) return null

  const label = translate(working ? 'Chat em andamento' : 'Resposta concluída')
  return <span role="status" className="pointer-events-none absolute right-0.5 top-0.5 grid size-3 place-items-center rounded-full bg-whx-surface">
    <span className="sr-only">{label}</span>
    {working
      ? <span aria-hidden="true" className="relative grid size-1.5 place-items-center rounded-full bg-whx-accent before:absolute before:inset-0 before:rounded-full before:bg-whx-accent/60 motion-safe:before:animate-ping"/>
      : <span aria-hidden="true" className="text-whx-success motion-safe:transition-[opacity,scale] motion-safe:duration-200 motion-safe:starting:scale-75 motion-safe:starting:opacity-0"><Icon name="check" size={10}/></span>}
  </span>
}
