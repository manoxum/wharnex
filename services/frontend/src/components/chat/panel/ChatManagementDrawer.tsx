import { translate as uiText, formatMessage, interfaceLocale } from '../../../lib/workspace/localization'
import { Button, EmptyState, IconButton, PanelHeader, StatusBadge } from '../../presentation/workbench'
import { ToolSearch, ToolToolbar } from '../../presentation/tools'
import { WorkbenchTabs } from '../../presentation/tabs'
import { useState, type ComponentProps } from 'react'
import { promptDialog } from '../../../lib/desktop/bridge/appDialog'
import { ChatPanel } from './ChatPanel'
import { ChatArchivePreview } from './management'

export type ChatManagementDrawerProps = {
  projectPath: string
  savedChats: ComponentProps<typeof ChatPanel>['archivedChats']
  archivedChats: ComponentProps<typeof ChatPanel>['archivedChats']
  busy: boolean
  onRestoreSaved?: (chatId: string) => Promise<void>
  onArchiveSaved?: (chatId: string) => Promise<void>
  onRestoreArchived: ComponentProps<typeof ChatPanel>['onRestoreChat']
  onDeleteArchived: ComponentProps<typeof ChatPanel>['onDeleteArchivedChat']
  onRename: ComponentProps<typeof ChatPanel>['onRenameChat']
  onGenerate: ComponentProps<typeof ChatPanel>['onGenerateChatTitle']
  onClose: () => void
}

export function ChatManagementDrawer(props: ChatManagementDrawerProps) {
  const { projectPath, savedChats, archivedChats, busy, onRestoreSaved, onArchiveSaved, onRestoreArchived, onDeleteArchived, onRename, onGenerate, onClose } = props
  const [tab, setTab] = useState<'saved' | 'archived'>(() => savedChats.length ? 'saved' : 'archived')
  const [query, setQuery] = useState('')
  const [preview, setPreview] = useState<string>()
  const chats = tab === 'saved' ? savedChats : archivedChats
  const visible = chats.filter((chat) => chat.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const previewChat = chats.find((chat) => chat.id === preview)
  const emptyTitle = chats.length ? 'Nenhum resultado' : tab === 'saved' ? 'Ainda não há chats guardados' : 'Ainda não há chats arquivados'
  const emptyDetail = chats.length ? 'Tente pesquisar por outro título.' : tab === 'saved' ? 'Guardar suspende o chat e deixa as execuções em standby até reativar ou arquivar.' : 'Os chats fechados ficam organizados aqui sem perder o histórico.'
  return <section className="@container flex h-full min-h-0 flex-col bg-whx-bg text-whx-text" aria-label={uiText('Gestão de chats')}>
    <PanelHeader title={uiText('Gestão de chats')} icon="archive" actions={<IconButton label={uiText('Fechar Gestão de chats')} icon="close" onClick={onClose}/>}/>
    <WorkbenchTabs label={uiText('Estado dos chats')} value={tab} onChange={(next) => { setTab(next); setQuery(''); setPreview(undefined) }} items={[
      { id: 'saved', label: uiText('Guardados'), icon: 'save', badge: savedChats.length },
      { id: 'archived', label: uiText('Arquivados'), icon: 'archive', badge: archivedChats.length },
    ]}/>
    <ToolToolbar>
      <ToolSearch label={tab === 'saved' ? uiText('Pesquisar chats guardados') : uiText('Pesquisar chats arquivados')} value={query} onChange={setQuery}/>
      <span className="shrink-0 font-mono text-whx-caption text-whx-faint" aria-live="polite">{visible.length} / {chats.length}</span>
    </ToolToolbar>
    <div className="min-h-0 flex-1 overflow-y-auto">
      {visible.length ? <div className="grid content-start gap-1.5 p-2">{visible.map((chat) => {
        const stateAt = tab === 'saved' ? (chat.savedAt || chat.updatedAt) : (chat.archivedAt || chat.updatedAt)
        return <article key={chat.id} className={`group grid min-w-0 gap-2 rounded-xl border p-3 transition-colors ${preview === chat.id ? 'border-whx-accent/40 bg-whx-accent-soft' : 'border-whx-border-soft bg-whx-surface hover:bg-whx-hover focus-within:bg-whx-hover'}`}>
          <button type="button" onClick={() => setPreview(chat.id)} className="!grid !min-w-0 !gap-2 !rounded-lg !border-0 !bg-transparent !p-0 !text-left !shadow-none focus-visible:!outline-whx-focus" aria-label={formatMessage('Pré-visualização de {title}', { title: chat.title })}>
            <span className="flex min-w-0 items-start justify-between gap-3"><strong className="min-w-0 break-words text-whx-body font-semibold leading-snug text-whx-text">{chat.title}</strong><StatusBadge icon={chat.chatgptUrl ? 'chatgpt' : 'workspace'}>{chat.chatgptUrl ? 'ChatGPT' : uiText('Local')}</StatusBadge></span>
            <time className="text-whx-caption text-whx-faint" dateTime={stateAt}>{uiText(tab === 'saved' ? 'Guardado' : 'Encerramento')} · {new Date(stateAt).toLocaleString(interfaceLocale())}</time>
          </button>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={formatMessage('Ações de {path}', { path: chat.title })}>
            <Button icon="knowledge" tone="quiet" onClick={() => setPreview(chat.id)}>{uiText('Ler conversa')}</Button>
            <span className="flex-1"/>
            <IconButton icon="rename" disabled={busy} label={formatMessage('Renomear {title}', { title: chat.title })} onClick={() => void promptDialog({ title: uiText('Renomear chat'), inputLabel: uiText('Novo nome'), initialValue: chat.title, confirmLabel: uiText('Renomear') }).then((title) => { if (title) return onRename?.(chat.id, title) })}/>
            {tab === 'archived' && <IconButton icon="agent" disabled={busy || !chat.chatgptUrl} label={formatMessage('Gerar nome para {title}', { title: chat.title })} onClick={() => void onGenerate?.(chat.id)}/>}
            {tab === 'saved' ? <>
              <IconButton icon="archive" disabled={busy || !onArchiveSaved} label={formatMessage('Arquivar {title}', { title: chat.title })} onClick={() => void onArchiveSaved?.(chat.id)}/>
              <Button icon="refresh" disabled={busy || !onRestoreSaved} aria-label={formatMessage('Reativar {title}', { title: chat.title })} onClick={() => void onRestoreSaved?.(chat.id)}>{uiText('Reativar')}</Button>
            </> : <IconButton icon="trash" tone="danger" disabled={busy} label={formatMessage('Eliminar definitivamente {title}', { title: chat.title })} onClick={() => void onDeleteArchived(chat.id)}/>}
          </div>
        </article>
      })}</div> : <EmptyState icon="archive" title={uiText(emptyTitle)} description={uiText(emptyDetail)}/>}
    </div>
    {previewChat && <ChatArchivePreview chat={previewChat} projectPath={projectPath} saved={tab === 'saved'} busy={busy} onClose={() => setPreview(undefined)} onArchive={onArchiveSaved} onRestore={tab === 'saved' ? onRestoreSaved : onRestoreArchived}/>}
  </section>
}
