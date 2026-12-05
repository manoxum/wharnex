import { isCliEngine } from '../../../../lib/engine'
/** Browser engines remain suspended in the editor; its CLI companion keeps its owned stream. */
export function suspendWorkbenchEngine(active: boolean, mode: string, engine: string | undefined, obscured: boolean) {
  return !active || obscured || (mode !== 'agent' && !(mode === 'editor' && isCliEngine(engine)))
}
