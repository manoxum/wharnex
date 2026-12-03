import { ChatComposerSessionControls } from '../../engine'
import { isCliEngine, type PlannerEngine } from '../../../lib/engine'
import type { ChatPanelProps } from './panelTypes'

/** Keep the composer configuration contract together when the active engine changes. */
export function ChatPanelConfiguration({ controls, engine }: { controls: ChatPanelProps; engine: PlannerEngine }) {
  if (controls.compactComposer && !isCliEngine(engine)) return null
  return <ChatComposerSessionControls {...controls} engine={engine} hasContext={controls.items.some((entry) => Boolean(entry.text?.trim()))}/>
}
