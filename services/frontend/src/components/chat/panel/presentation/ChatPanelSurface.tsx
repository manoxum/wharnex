import type { ReactNode } from 'react'

export function ChatPanelSurface({ children, embedded, composerOnly, compactComposer }: {
  children: ReactNode; embedded?: boolean; composerOnly?: boolean; compactComposer?: boolean
}) {
  return <section className={`chat-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-whx-border-soft bg-whx-surface text-whx-text ${embedded ? 'embedded' : ''} ${composerOnly ? 'composer-only' : ''} ${compactComposer ? 'compact-composer' : ''}`}>{children}</section>
}
