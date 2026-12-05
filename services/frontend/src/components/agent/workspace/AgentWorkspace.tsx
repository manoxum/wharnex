import { isCliEngine } from '../../../lib/engine'
import { AgentPaneChrome, EditorConversationPicker, useConversationOverflow, useConversationTabMenu } from './chrome'
import { useAgentPaneLayout } from './chrome/useAgentPaneLayout'
import { AgentChatSurface } from './AgentChatSurface'
import { AgentSurfaceTabs } from './AgentSurfaceTabs'
import { ChatTabs } from '../../chat/navigation'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { workspaceDragEndedOutside, type WorkspaceSurfaceTransferPoint } from '../../../lib/workspace/layout/workspaceSurface'
import type { Session } from '../../../types'
import { ChatPanel, type ChatPanelHandle } from '../../chat/panel/ChatPanel'
import type { ChatViewportStore } from '../../chat/panel/useProgressiveChatHistory'
import { Inspector, type InspectorTab } from '../../editor/inspector/Inspector'
import { Icon } from '../../presentation/chrome/Icon'
import { type AttentionItem, type AttentionTarget, type AttentionTone } from '../../../lib/attention/center/attentionCenter'
import { boundedAgentChatWidth } from '../../../lib/agent/runtime/agentLayout'
import { AgentWorkSurfaces } from './AgentWorkSurfaces'
import { cliWorkspaceAppearance } from './cli/layout'

type AgentPaneFocus = 'chat' | 'inspector'
export function AgentWorkspace({ session, busy, attentionItems = [], chatgptAttentionNonce = 0, inspectorAttention, singlePane: requestedSinglePane = false, deskChrome = false, onOpenAttentionDrawer, chatProps, inspectorProps, onExportChat, onReorderChat, surfaceMode = false, minimalSurface = false, onDetachChat, onSplitChat }: {
  session: Session
  busy: boolean
  attentionItems?: AttentionItem[]
  chatgptAttentionNonce?: number
  inspectorAttention?: { tab: InspectorTab; nonce: number }
  singlePane?: boolean
  deskChrome?: boolean
  onOpenAttention: (item: AttentionItem) => Promise<void>
  onAttentionAction: (item: AttentionItem) => Promise<void>
  onOpenAttentionDrawer: () => void
  chatProps: ComponentProps<typeof ChatPanel>
  inspectorProps: ComponentProps<typeof Inspector>
  onExportChat?: () => Promise<void>
  onReorderChat: (sourceChatId: string, targetChatId: string) => void
  railVisible?: boolean
  surfaceMode?: boolean
  minimalSurface?: boolean
  onDetachChat?: (chatId: string, point?: WorkspaceSurfaceTransferPoint) => void
  onSplitChat?: (chatId: string, direction: 'vertical' | 'horizontal') => void
}) {
  const { workspaceRef, singlePane, chatColumn, resizeChat } = useAgentPaneLayout(deskChrome, requestedSinglePane)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(deskChrome || inspectorProps.config?.planner === 'manual' ? 'chatgpt' : 'plan')
  const [singlePaneSurface, setSinglePaneSurface] = useState<'chat' | 'inspector'>('chat')
  const [focusedPane, setFocusedPane] = useState<AgentPaneFocus>('chat')
  const chatViewportStoreRef = useRef<ChatViewportStore>(new Map())
  const chatPanelRef = useRef<ChatPanelHandle>(null)
  const [draggedChatId, setDraggedChatId] = useState('')
  const [dropTargetChatId, setDropTargetChatId] = useState('')
  const { chatTabMenu, setChatTabMenu } = useConversationTabMenu()
  const { chatTabsRef, overflowRef, overflowTriggerRef, hiddenChatIds, setHiddenChatIds, overflowOpen, setOverflowOpen } = useConversationOverflow(chatProps.chats)
  const archived = chatProps.archivedChats || []
  const hiddenChats = chatProps.chats.filter((chat) => hiddenChatIds.includes(chat.id))
  useEffect(() => {
    if (!singlePane) return
    setSinglePaneSurface('chat')
    setFocusedPane('chat')
  }, [singlePane])
  useEffect(() => {
    const openDrawer = () => onOpenAttentionDrawer()
    window.addEventListener('wharnex:open-attention-drawer', openDrawer)
    return () => window.removeEventListener('wharnex:open-attention-drawer', openDrawer)
  }, [onOpenAttentionDrawer])
  // Attention routing switches the inspector to the surface that needs a human,
  // but it never dismisses the left panel: the drawer closes only when the
  // operator asks it to, so incoming attention cannot pull away the plans,
  // runtime or Git view they were reading.
  useEffect(() => {
    if (!chatgptAttentionNonce) return
    setInspectorTab('chatgpt')
    setFocusedPane('inspector')
    if (singlePane) setSinglePaneSurface('inspector')
  }, [chatgptAttentionNonce, singlePane])
  useEffect(() => {
    if (!inspectorAttention?.nonce) return
    setInspectorTab(inspectorAttention.tab)
    setFocusedPane('inspector')
    if (singlePane) setSinglePaneSurface('inspector')
  }, [inspectorAttention, singlePane])
  function openInspector(tab: InspectorTab) {
    setInspectorTab(tab)
    setFocusedPane('inspector')
    if (singlePane) setSinglePaneSurface('inspector')
  }

  // A CLI engine lives on the Engine surface: select it so the terminal fills the pane (adr/ADR-0100).
  const activeCliEngine = isCliEngine(inspectorProps.chat?.engine)
  const splitHeader = deskChrome && !singlePane && !activeCliEngine && !isCliEngine(chatProps.resolvedEngine)
  useEffect(() => { if (activeCliEngine) setInspectorTab('chatgpt') }, [activeCliEngine, inspectorProps.chat?.id])

  function attentionTone(target: AttentionTarget): AttentionTone | undefined {
    const tones = attentionItems.filter((item) => item.chatId === chatProps.activeChatId && item.target === target).map((item) => item.tone)
    if (tones.includes('danger')) return 'danger'
    if (tones.includes('warning')) return 'warning'
    if (tones.includes('success')) return 'success'
    return undefined
  }

  function surfaceAttention(target: AttentionTarget) {
    return attentionItems.filter((item) => item.chatId === chatProps.activeChatId && item.target === target)
  }

  function surfaceTabTitle(target: AttentionTarget, fallback: string) {
    const items = surfaceAttention(target)
    return items.length ? `${fallback} · ${items.map((item) => item.title).join(' · ')}` : fallback
  }

  function beginChatDrag(event: React.DragEvent<HTMLDivElement>, chatId: string) {
    setDraggedChatId(chatId)
    setDropTargetChatId('')
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', chatId)
  }

  function dropChat(event: React.DragEvent<HTMLDivElement>, targetChatId: string) {
    event.preventDefault()
    const sourceChatId = draggedChatId || event.dataTransfer.getData('text/plain')
    setDraggedChatId('')
    setDropTargetChatId('')
    setOverflowOpen(false)
    if (sourceChatId && sourceChatId !== targetChatId) onReorderChat(sourceChatId, targetChatId)
  }

  function moveChatWithKeyboard(event: React.KeyboardEvent<HTMLButtonElement>, chatId: string) {
    if (!event.altKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
    const index = chatProps.chats.findIndex((chat) => chat.id === chatId)
    const target = chatProps.chats[index + (event.key === 'ArrowLeft' ? -1 : 1)]
    if (!target) return
    event.preventDefault()
    onReorderChat(chatId, target.id)
  }

  function trackPointerDrag(event: React.PointerEvent<HTMLButtonElement>, update: (clientX: number) => void) {
    event.currentTarget.setPointerCapture(event.pointerId)
    const move = (moveEvent: PointerEvent) => update(moveEvent.clientX)
    const finish = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', finish) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', finish)
  }

  function beginResize(event: React.PointerEvent<HTMLButtonElement>) {
    const root = workspaceRef.current
    if (!root) return
    const rect = root.getBoundingClientRect()
    // The activity rail and the side drawer are the shell's, outside this grid,
    // so the chat column starts at this element's own left edge.
    trackPointerDrag(event, (clientX) => {
      const next = boundedAgentChatWidth(clientX - rect.left, rect.width)
      if (!next) return
      resizeChat(next)
    })
  }
  const surfaceTabs = <AgentSurfaceTabs cli={activeCliEngine} singlePane={singlePane} chatSelected={singlePane && singlePaneSurface === 'chat'} inspectorTab={inspectorTab} conflict={Boolean(session.integration_conflict)}
    onChat={() => { setSinglePaneSurface('chat'); setFocusedPane('chat') }} onInspector={openInspector} attention={surfaceAttention} tone={attentionTone} title={surfaceTabTitle}/>

  if (minimalSurface && !activeCliEngine) return <section ref={workspaceRef} className="agent-workspace agent-surface-only">
    <div className="agent-chat-stage"><AgentChatSurface chatProps={chatProps} inspectorProps={inspectorProps} panelRef={chatPanelRef} viewportStore={chatViewportStoreRef.current} onExportChat={onExportChat}/></div>
  </section>

  return <section
    ref={workspaceRef}
    className={`agent-workspace${singlePane ? ' single-pane' : ''}${activeCliEngine ? ` cli-surface ${cliWorkspaceAppearance}` : ''} agent-rail-unified`.trim()}
    data-focused-pane={focusedPane}
    data-inspector-tab={inspectorTab}
    style={chatColumn ? { '--agent-chat-width': chatColumn } as React.CSSProperties : undefined}
  >
    <AgentPaneChrome compactConversations={<EditorConversationPicker chat={chatProps} onExport={onExportChat}/>} split={splitHeader} inspectorTab={inspectorTab} tabs={surfaceTabs} conversations={<>
      {!surfaceMode && <button className="chat-new-button" onClick={() => void chatProps.onNewChat()} title="Novo chat" aria-label="Novo chat"><Icon name="plus" size={14}/></button>}
      {!surfaceMode && archived.length > 0 && <button className="chat-new-button chat-reopen-button" disabled={busy} onClick={() => void chatProps.onRestoreChat(archived[0].id)} title={`Reabrir último chat fechado: ${archived[0].title}`} aria-label="Reabrir último chat fechado"><Icon name="refresh" size={13}/></button>}
      <ChatTabs chats={chatProps.chats} activeId={chatProps.activeChatId} rootRef={chatTabsRef}
        onSelect={(id) => void chatProps.onSelectChat(id)} onArchive={(id) => void chatProps.onArchiveChat(id)}
        onScroll={() => { const root = chatTabsRef.current; if (!root) return; const bounds = root.getBoundingClientRect(); setHiddenChatIds(Array.from(root.querySelectorAll<HTMLElement>('.chat-tab-group[data-chat-id]')).filter((node) => { const rect = node.getBoundingClientRect(); return rect.left < bounds.left - 1 || rect.right > bounds.right + 1 }).map((node) => node.dataset.chatId || '').filter(Boolean)) }}
        draggedId={draggedChatId} dropTargetId={dropTargetChatId} onDragStart={surfaceMode ? undefined : beginChatDrag}
        onDragEnter={(id) => { if (draggedChatId && draggedChatId !== id) setDropTargetChatId(id) }} onDrop={dropChat}
        onContextMenu={(event, id) => { event.preventDefault(); setChatTabMenu({ chatId: id, x: event.clientX, y: event.clientY }) }}
        onDragEnd={(event, id) => { if (onDetachChat && workspaceDragEndedOutside(event)) onDetachChat(id, { screenX: event.screenX, screenY: event.screenY }); setDraggedChatId(''); setDropTargetChatId('') }}
        onTabKeyDown={moveChatWithKeyboard}/>

      <div className="agent-chat-fixed-tools">
        {hiddenChats.length > 0 && <div className="chat-overflow-control" ref={overflowRef}>
          <button ref={overflowTriggerRef} type="button" className="chat-overflow-trigger" aria-haspopup="menu" aria-expanded={overflowOpen} aria-label={`Chats fora da área visível, ${hiddenChats.length}`} title={`${hiddenChats.length} chat(s) fora da área visível`} onClick={() => setOverflowOpen((current) => !current)}><Icon name="list" size={15}/><span>{hiddenChats.length}</span></button>
          {overflowOpen && <div className="chat-overflow-menu" role="menu" aria-label="Chats não visíveis">
            {hiddenChats.map((chat) => <div key={chat.id} data-chat-id={chat.id} draggable className={[chat.id === chatProps.activeChatId ? 'chat-overflow-row active' : 'chat-overflow-row', chat.id === draggedChatId ? 'dragging' : '', chat.id === dropTargetChatId ? 'drop-target' : ''].filter(Boolean).join(' ')} onDragStart={(event) => beginChatDrag(event, chat.id)} onDragEnter={() => { if (draggedChatId && draggedChatId !== chat.id) setDropTargetChatId(chat.id) }} onDragOver={(event) => { if (draggedChatId && draggedChatId !== chat.id) { event.preventDefault(); event.dataTransfer.dropEffect = 'move' } }} onDrop={(event) => dropChat(event, chat.id)} onDragEnd={(event) => { if (onDetachChat && workspaceDragEndedOutside(event)) onDetachChat(chat.id, { screenX: event.screenX, screenY: event.screenY }); setDraggedChatId(''); setDropTargetChatId('') }}>
              <button type="button" role="menuitem" className="chat-overflow-open" onClick={() => { setOverflowOpen(false); void chatProps.onSelectChat(chat.id); window.requestAnimationFrame(() => Array.from(chatTabsRef.current?.querySelectorAll<HTMLElement>('.chat-tab-group[data-chat-id]') || []).find((node) => node.dataset.chatId === chat.id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })) }} title={chat.title} aria-label={`Abrir chat ${chat.title}`}><span>{chat.title}</span><i className={chat.chatgptUrl ? 'chat-link-dot linked' : 'chat-link-dot'} aria-hidden="true"/></button>
              <button type="button" className="chat-overflow-action" disabled={busy} onClick={() => void chatProps.onArchiveChat(chat.id)} title={`Fechar e arquivar ${chat.title}`} aria-label={`Fechar e arquivar chat ${chat.title}`}><Icon name="close" size={12}/></button>
            </div>)}
          </div>}
        </div>}
        {!splitHeader && surfaceTabs}
      </div>
    </>}/>
    {chatTabMenu && <div className="chat-tab-context-menu" role="menu" aria-label="Ações da tab de chat" style={{ left: chatTabMenu.x, top: chatTabMenu.y }} onPointerDown={(event) => event.stopPropagation()}>
      {chatProps.onSaveChat && <button type="button" role="menuitem" disabled={busy} onClick={() => { const chatId = chatTabMenu.chatId; setChatTabMenu(undefined); void chatProps.onSaveChat?.(chatId) }}><Icon name="save" size={12}/>Guardar em standby</button>}
      {onSplitChat && <><button type="button" role="menuitem" onClick={() => { const chatId = chatTabMenu.chatId; setChatTabMenu(undefined); onSplitChat(chatId, 'vertical') }}><Icon name="arrow-right" size={12}/>Dividir à direita</button><button type="button" role="menuitem" onClick={() => { const chatId = chatTabMenu.chatId; setChatTabMenu(undefined); onSplitChat(chatId, 'horizontal') }}><Icon name="arrow-down" size={12}/>Dividir abaixo</button></>}
    </div>}

    <AgentWorkSurfaces cli={activeCliEngine} singlePane={singlePane} surface={singlePaneSurface} inspectorTab={inspectorTab}
      onFocus={setFocusedPane} onInspector={openInspector} onResize={beginResize} chatProps={chatProps} inspectorProps={inspectorProps}
      panelRef={chatPanelRef} viewportStore={chatViewportStoreRef.current} onExportChat={onExportChat}/>

  </section>
}
