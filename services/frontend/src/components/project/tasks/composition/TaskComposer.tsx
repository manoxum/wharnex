import { useEffect, useRef, type ComponentProps } from 'react'
import { ChatPanel } from '../../../chat/panel/ChatPanel'
import { Button } from '../../../presentation/workbench'
import { Icon } from '../../../presentation/chrome/Icon'
import { desktopBridge } from '../../../../lib/desktop/bridge/desktop'
import { translate as uiText } from '../../../../lib/workspace/localization'
import type { Session } from '../../../../types'

type Props = {
  session: Session; chatProps: ComponentProps<typeof ChatPanel>; busy: boolean
  onClose: () => void; onSend: (message: string, attachments: File[], projectFiles: string[]) => Promise<void>
}
/** Task capture reuses rich text and references; it does not inherit a chat's CLI controls. */
export function TaskComposer({ session, chatProps, busy, onClose, onSend }: Props) {
  const root = useRef<HTMLElement>(null)
  useEffect(() => { root.current?.querySelector<HTMLElement>('[contenteditable=true]')?.focus() }, [])
  return <section ref={root} aria-label={uiText('Nova ideia')} className="shrink-0 overflow-auto border-t border-whx-border-soft bg-whx-surface px-3 py-3 max-h-[60%]">
    <div className="mx-auto grid w-full max-w-[840px] min-w-0 gap-2">
      <header className="flex min-h-8 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-whx-soft"><Icon name="plus" size={16}/><h3 className="!m-0 !text-whx-label !font-semibold">{uiText('Adicionar tarefa')}</h3></div>
        <Button icon="close" tone="quiet" aria-label={uiText('Fechar nova ideia')} className="!min-h-7 !px-2 !py-1 !text-whx-caption" disabled={busy} onClick={onClose}>{uiText('Fechar')}</Button>
      </header>
      <div className="min-h-0 min-w-0 [&_.chat-panel]:!w-full [&_.chat-panel]:!min-h-0 [&_.chat-panel]:!border-0 [&_.chat-panel]:!bg-transparent [&_.composer]:!m-0 [&_.composer]:!w-full [&_.composer]:!border-whx-border [&_.composer]:!bg-whx-bg [&_.composer]:!shadow-none [&&_.composer-footer>div:first-child]:!flex [&&_.composer-footer>div:first-child]:!flex-nowrap [&&_.composer-action-row]:!w-auto [&&_.composer-action-row]:!basis-auto [&&_.composer-action-row]:!flex-nowrap [&_.composer:focus-within]:!shadow-none [&_.composer:focus-within]:!border-whx-focus">
        <ChatPanel onNewChat={chatProps.onNewChat} onSelectChat={chatProps.onSelectChat} onArchiveChat={chatProps.onArchiveChat} onRestoreChat={chatProps.onRestoreChat} onDeleteArchivedChat={chatProps.onDeleteArchivedChat} onOpenFile={chatProps.onOpenFile} session={session} engine="whx" resolvedEngine="whx" items={[]} chats={[]} archivedChats={[]} activeChatId={`project-todo-${session.id}`} busy={busy} composerOnly compactComposer attachmentsEnabled={Boolean(desktopBridge())}
          composerPlaceholder={uiText('Descreva a ideia, necessidade, erro ou melhoria…')} composerSendLabel={uiText('Adicionar TODO')} composerHint={uiText('Use @file, @ref ou @attach para adicionar contexto.')} onSend={onSend}/>
      </div>
    </div>
  </section>
}
