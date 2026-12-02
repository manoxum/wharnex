import type { CliEngine, CliHold } from '../../../lib/engine'
import { useCliActivity } from '../../../lib/engine/activity'
import { CliPauseControl } from '../CliRunControls'
import { CliUsageMeters } from '../CliUsageMeters'

export function CliComposerActivity({ chatId, sessionId, engine, account, cliSessionId, hold, onPause, onResume }: {
  chatId: string; sessionId: string; engine: CliEngine; account?: string; cliSessionId?: string
  hold?: CliHold; onPause?: () => void; onResume?: () => void
}) {
  const activity = useCliActivity(chatId)
  const working = !hold && (activity === 'working' || activity === 'blocked')
  return <>
    <CliUsageMeters sessionId={sessionId} engine={engine} account={account} cliSessionId={cliSessionId} working={working}/>
    <CliPauseControl hold={hold} working={working} onPause={onPause} onResume={onResume}/>
  </>
}
