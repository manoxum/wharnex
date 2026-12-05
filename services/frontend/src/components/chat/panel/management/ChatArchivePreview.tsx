import { translate as uiText, formatMessage, interfaceLocale } from '../../../../lib/workspace/localization'
import { loadChat } from '../../../../lib/chat/history/workspaceMemory'
import { Button, EmptyState, IconButton, PanelHeader } from '../../../presentation/workbench'
import { InternalWindow } from '../../../workspace/window/InternalWindow'
import { MarkdownContent } from '../../../presentation/content/MarkdownContent'
import type { ChatManagementDrawerProps } from '../ChatManagementDrawer'

type Chat = ChatManagementDrawerProps['savedChats'][number]
export function ChatArchivePreview({ chat, projectPath, saved, busy, onClose, onArchive, onRestore }: {
  chat: Chat; projectPath: string; saved: boolean; busy: boolean; onClose: () => void
  onArchive?: (id: string) => Promise<void>; onRestore?: (id: string) => Promise<void>
}) {
  const title = formatMessage('Pré-visualização de {title}', { title: chat.title })
  const items = loadChat(projectPath, chat.id)
  return <InternalWindow title={title} onClose={onClose}>
    <section role="dialog" aria-label={title} className="flex h-[min(760px,85dvh)] w-[min(880px,94vw)] min-w-0 flex-col overflow-hidden rounded-xl border border-whx-border bg-whx-bg text-whx-text [[data-internal-window-sized=true]_&]:!h-full [[data-internal-window-sized=true]_&]:!w-full">
      <PanelHeader managed={false} translateTitle={false} title={chat.title} description={uiText(saved ? 'Em standby' : 'Somente leitura')} icon="archive" actions={<IconButton label={uiText('Fechar pré-visualização')} icon="close" onClick={onClose}/>}/>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {items.length ? items.map((item) => <article key={item.id} className="mx-auto grid max-w-[70ch] gap-2 border-b border-whx-border-soft py-5 last:border-0">
          <small className="text-whx-caption font-medium text-whx-faint">{item.source === 'chatgpt' ? 'ChatGPT' : item.source === 'wharness' ? 'WHX' : uiText('Você')} · {item.createdAt ? new Date(item.createdAt).toLocaleString(interfaceLocale()) : ''}</small>
          <MarkdownContent markdown={item.text}/>
        </article>) : <EmptyState title={uiText('Sem mensagens guardadas')} icon="archive"/>}
      </div>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-whx-border-soft bg-whx-side px-4 py-3">
        <p className="!m-0 max-w-[45ch] !text-whx-caption !leading-relaxed !text-whx-faint">{uiText(saved ? 'Execuções e automação estão em standby. A conversa remota permanece intacta.' : 'Envio e processamento permanecem bloqueados até restaurar.')}</p>
        <div className="flex gap-2">
          {saved && <Button icon="archive" disabled={busy || !onArchive} onClick={() => void onArchive?.(chat.id)}>{uiText('Arquivar')}</Button>}
          <Button tone="primary" icon="refresh" disabled={busy || !onRestore} onClick={() => void onRestore?.(chat.id)}>{uiText(saved ? 'Reativar chat' : 'Restaurar chat')}</Button>
        </div>
      </footer>
    </section>
  </InternalWindow>
}
