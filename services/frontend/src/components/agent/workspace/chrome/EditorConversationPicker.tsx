import { useState } from 'react'
import type { ChatPanelProps } from '../../../chat/panel/panelTypes'
import { Icon } from '../../../presentation/chrome/Icon'
import { Button, ControlPopover, Input } from '../../../presentation/workbench'
export function EditorConversationPicker({ chat, onExport }: { chat: ChatPanelProps; onExport?: () => Promise<void> }) {
  const [query, setQuery] = useState('')
  const current = chat.chats.find(item => item.id === chat.activeChatId)
  const needle = query.trim().toLocaleLowerCase()
  const open = chat.chats.filter(item => item.title.toLocaleLowerCase().includes(needle))
  const archived = (chat.archivedChats || []).filter(item => item.title.toLocaleLowerCase().includes(needle))
  return <div className="min-w-0 flex-1 [&>button]:!h-7 [&>button]:!min-h-7 [&>button]:!max-w-full [&>button]:!justify-start [&>button]:!gap-1 [&>button]:!border-0 [&>button]:!bg-transparent [&>button]:!px-1 [&>button]:!shadow-none [&>button>svg]:!size-3 [&>button>svg]:rotate-90">
    <ControlPopover icon="chevron-right" triggerLabel="Switch assistant conversation" triggerTitle={current?.title || 'Assistant conversations'} triggerAdornment={<span className="order-first min-w-0 truncate text-whx-label font-medium">{current?.title || 'Assistant'}</span>} label="Conversations" layout="document-list" density="compact">
      {close => <div className="flex min-h-0 flex-col gap-2">
        <Input type="search" data-popover-autofocus aria-label="Find assistant conversation" placeholder="Find a conversation…" className="!h-8 !min-h-8 !text-whx-caption" value={query} onChange={event => setQuery(event.target.value)}/>
        <div className="min-h-0 max-h-56 overflow-y-auto [scrollbar-width:thin]">
          {open.map(item => <button key={item.id} type="button" aria-pressed={item.id === chat.activeChatId} title={item.title} className={`!flex !min-h-8 !w-full !items-center !gap-2 !rounded-lg !border-0 !px-2 !py-1.5 !text-left !text-whx-label !shadow-none ${item.id === chat.activeChatId ? '!bg-whx-accent-soft !text-whx-text' : '!bg-transparent !text-whx-soft hover:!bg-whx-hover'}`} onClick={() => { close(); void chat.onSelectChat(item.id) }}><Icon name="conversation" size={14}/><span className="min-w-0 flex-1 truncate">{item.title}</span>{item.id === chat.activeChatId && <Icon name="check" size={13}/>}</button>)}
          {archived.length > 0 && <><p className="!mb-1 !mt-3 px-2 text-whx-caption text-whx-faint">Restore conversation</p>{archived.map(item => <Button key={item.id} icon="archive" disabled={chat.busy} className="!min-h-8 !w-full !justify-start !border-0 !bg-transparent !text-whx-caption" onClick={() => { close(); void chat.onRestoreChat(item.id) }}>{item.title}</Button>)}</>}
          {!open.length && !archived.length && <p className="!m-0 p-3 text-whx-caption text-whx-faint">No matching conversations.</p>}
        </div>
        <div className="grid gap-1 border-t border-whx-border-soft pt-2">
          <Button icon="plus" className="!min-h-8 !justify-start !border-0 !bg-transparent !text-whx-caption" onClick={() => { close(); void chat.onNewChat() }}>New conversation</Button>
          {chat.onSaveChat && <Button icon="save" disabled={chat.busy} className="!min-h-8 !justify-start !border-0 !bg-transparent !text-whx-caption" onClick={() => { close(); void chat.onSaveChat?.(chat.activeChatId) }}>Save conversation</Button>}
          {onExport && <Button icon="download" className="!min-h-8 !justify-start !border-0 !bg-transparent !text-whx-caption" onClick={() => { close(); void onExport() }}>Export conversation</Button>}
          <Button icon="archive" disabled={chat.busy} className="!min-h-8 !justify-start !border-0 !bg-transparent !text-whx-caption" onClick={() => { close(); void chat.onArchiveChat(chat.activeChatId) }}>Archive conversation</Button>
        </div>
      </div>}
    </ControlPopover>
  </div>
}
