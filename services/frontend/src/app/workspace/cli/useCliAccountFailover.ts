import { useEffect, useRef } from 'react'
import type { WorkspaceChat } from '../../../lib/chat'
import { isCliEngine } from '../../../lib/engine'
import { selectPriorityAccount } from '../../../lib/engine/profiles'
import { createCliAccountSwitch } from './accountSwitch'

type Dependencies = Pick<Parameters<typeof createCliAccountSwitch>[0], 'closeTerminal' | 'transfer' | 'updateChat'>
export function useCliAccountFailover(chats: WorkspaceChat[], projectPath: string, dependencies: Dependencies, onError: (message: string) => void) {
  const latest = useRef(chats)
  latest.current = chats
  const attempts = useRef(new Set<string>())
  useEffect(() => {
    for (const chat of chats) {
      if (!isCliEngine(chat.engine) || chat.cliHold?.kind !== 'limit' || !chat.cliSessionId) continue
      const account = chat.cliAccount || 'default'
      if (chat.cliHold.accountId && chat.cliHold.accountId !== account) continue
      const key = `${chat.id}:${account}:${chat.cliHold.since}`
      if (attempts.current.has(key)) continue
      attempts.current.add(key)
      const engine = chat.engine
      void (async () => {
        const selected = await selectPriorityAccount(engine, account)
        const current = latest.current.find(({ id }) => id === chat.id)
        if (!selected || !current || current.cliHold !== chat.cliHold || current.engine !== engine || (current.cliAccount || 'default') !== account) return
        await createCliAccountSwitch({
          ...dependencies, chat: current, projectPath, sessionId: current.sessionId,
          getChat: () => latest.current.find(({ id }) => id === chat.id),
        })(selected)
      })().catch((error: unknown) => onError(error instanceof Error ? error.message : 'Falha ao mudar a conta esgotada.'))
    }
  }, [chats, projectPath, dependencies, onError])
}
