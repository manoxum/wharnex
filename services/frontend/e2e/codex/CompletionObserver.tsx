import { useEffect, useState } from 'react'
import { useCliWork } from '../../src/lib/engine/work'
import type { AttentionItem } from '../../src/lib/attention'
import { useCompletionNotifications } from '../../src/app/attention'

// The retired app-server thread ledger is not a source of CLI completion.
// Observe the human CLI's own structured work, and exercise the shared native
// notification channel without calling that output Wharnex-verified or Applied.
export function CompletionObserver() {
  const work = useCliWork({ chatId: 'a', engine: 'codex' })
  const [notices, setNotices] = useState<DesktopCompletionNotification[]>([])
  useEffect(() => {
    const notice = (event: Event) => setNotices(current => [...current, (event as CustomEvent<DesktopCompletionNotification>).detail])
    window.addEventListener('wharnex:fixture-completion', notice)
    return () => window.removeEventListener('wharnex:fixture-completion', notice)
  }, [])
  const items: AttentionItem[] = work.native?.completed ? [{
    id: `a:cli-completed:${work.native.at}`, chatId: 'a', chatTitle: 'Chat A', title: 'CLI concluída',
    detail: work.summary, tone: 'success', kind: 'task-completed', occurredAt: work.native.at,
  }] : []
  useCompletionNotifications('/fixture/wharnex', items)
  return <output aria-label="Notificações de conclusão" data-chat-id={notices.at(-1)?.chatId}>{notices.length} · {notices.at(-1)?.title || 'A aguardar conclusão'}</output>
}
