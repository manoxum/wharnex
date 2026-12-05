import type { HarnessEvent, Session } from '../../../../types'
import { IconButton, PanelHeader } from '../../../presentation/workbench'
import { OperationalOutput } from './OperationalOutput'

export function OutputDestination({ session, events, active, onClose }: { session: Session; events: HarnessEvent[]; active: boolean; onClose: () => void }) {
  return <section aria-label="Run output" className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-whx-surface">
    <PanelHeader title="Run output" description="Commands, results and execution history" icon="list" actions={<IconButton label="Close run output" icon="close" onClick={onClose}/>}/>
    <div className="min-h-0 flex-1 overflow-auto"><OperationalOutput session={session} events={events} active={active}/></div>
  </section>
}
