import type { CliEngine } from '../../../lib/engine'
import { CliComposerActivity } from '../../engine/activity'
import { IconButton } from '../../presentation/workbench'
import type { ChatPanelProps } from './panelTypes'

type Props = Pick<ChatPanelProps, 'session' | 'activeChatId' | 'cliAccount' | 'cliSessionId' | 'cliHold' | 'onCliPause' | 'onCliResume'> & {
  engine?: CliEngine; queueOpen: boolean; queueCount: number; onToggleQueue: () => void
}

export function ChatPanelStatus({ session, activeChatId, engine, cliAccount, cliSessionId, cliHold, onCliPause, onCliResume,
  queueOpen, queueCount, onToggleQueue }: Props) {
  const queue = <IconButton label="Fila de espera" icon="clipboard" badge={queueCount || undefined}
    aria-pressed={queueOpen} onClick={onToggleQueue}/>
  if (!engine) return queue
  return <CliComposerActivity chatId={activeChatId} sessionId={session.id} engine={engine} account={cliAccount}
    cliSessionId={cliSessionId} hold={cliHold} onPause={onCliPause} onResume={onCliResume} queue={queue}/>
}
