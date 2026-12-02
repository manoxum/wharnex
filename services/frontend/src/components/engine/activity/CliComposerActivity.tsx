import { cliHoldForAccount } from '../holds'
import { useCliAccountUsage } from '../../../lib/engine/consumption'
import { CliTaskControl } from '../work'
import { SubagentControl } from '../subagents'
import { ComposerQuestionControl, requestCliCompaction, useCliQuestionReady } from '../interaction'
import type { CliEngine, CliHold } from '../../../lib/engine'
import { useCliActivity } from '../../../lib/engine/activity'
import { CliPauseControl } from '../CliRunControls'
import { CliUsageMeters } from '../CliUsageMeters'

export function CliComposerActivity({ chatId, sessionId, engine, account, cliSessionId, hold, onPause, onResume }: {
  chatId: string; sessionId: string; engine: CliEngine; account?: string; cliSessionId?: string
  hold?: CliHold; onPause?: () => void; onResume?: () => void
}) {
  const usage = useCliAccountUsage(engine, account || 'default')
  const scopedHold = cliHoldForAccount(hold, engine, account || 'default', usage)
  const activity = useCliActivity(chatId)
  const ready = useCliQuestionReady(chatId)
  const working = !scopedHold && (activity === 'working' || activity === 'blocked')
  return <>
    <CliUsageMeters sessionId={sessionId} engine={engine} account={account} cliSessionId={cliSessionId} working={working} canCompact={ready && !scopedHold && activity === 'idle'} onCompact={() => requestCliCompaction(chatId)}/>
    <SubagentControl key={`${chatId}:${engine}:${account || 'default'}:${cliSessionId || ''}`} engine={engine} accountId={account} sessionId={cliSessionId}/>
    <CliTaskControl scope={{ chatId, engine, accountId: account }}/>
    <ComposerQuestionControl chatId={chatId}/>
    <CliPauseControl hold={scopedHold} working={working} onPause={onPause} onResume={onResume}/>
  </>
}
