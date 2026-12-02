import { useEffect, useRef } from 'react'
import type { WorkspaceChat } from '../../../lib/chat'
import { isCliEngine } from '../../../lib/engine'
import { cliHoldForAccount } from '../../../lib/engine/holds'
import { cliAccountUsageSnapshot } from '../../../lib/engine/consumption'

export function useCliAutoResume(chats: WorkspaceChat[], resume: (chatId: string) => Promise<void>) {
  const latest = useRef(chats)
  latest.current = chats
  useEffect(() => {
    const timers = chats.flatMap((chat) => {
      if (!isCliEngine(chat.engine) || !chat.cliAutoResume) return []
      const account = chat.cliAccount || 'default'
      const hold = cliHoldForAccount(chat.cliHold, chat.engine, account, cliAccountUsageSnapshot(chat.engine, account).usage)
      if (hold?.kind !== 'limit') return []
      const due = hold.resetAt ? hold.resetAt + 60_000 : hold.since + 20 * 60_000
      return [window.setTimeout(() => {
        const current = latest.current.find(({ id }) => id === chat.id)
        if (!current || current.engine !== chat.engine || (current.cliAccount || 'default') !== account || !current.cliAutoResume) return
        if (!isCliEngine(current.engine) || cliHoldForAccount(current.cliHold, current.engine, account, cliAccountUsageSnapshot(current.engine, account).usage)?.kind !== 'limit') return
        void resume(chat.id)
      }, Math.max(5_000, due - Date.now()))]
    })
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [chats, resume])
}
