import { whxChatAppearance } from './whxChatAppearance'
import type { ReactNode } from 'react'

export function ChatPanelSurface({ children, embedded, composerOnly, compactComposer, whx = false }: {
  children: ReactNode; embedded?: boolean; composerOnly?: boolean; compactComposer?: boolean; whx?: boolean
}) {
  return <section data-whx-chat={whx || undefined} className={`chat-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-whx-border-soft bg-whx-surface text-whx-text ${embedded ? 'embedded' : ''} ${composerOnly ? 'composer-only' : ''} ${compactComposer ? 'compact-composer' : ''} ${whx ? whxChatAppearance : ''}`}>{children}</section>
}
