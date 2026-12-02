import type { CliHold } from '../../../lib/engine'
import { useCliActivity } from '../../../lib/engine/activity'

export function CliActivityDot({ chatId, hold }: { chatId: string; hold?: CliHold }) {
  const state = useCliActivity(chatId)
  const working = !hold && (state === 'working' || state === 'blocked')
  return <i className={`inline-block size-1.5 shrink-0 rounded-full ${working ? 'bg-emerald-500' : 'bg-whx-soft/50'}`}
    data-cli-activity={working ? 'working' : 'idle'} role="img" aria-label={working ? 'Engine em execução' : 'Engine sem trabalho em execução'}/>
}
