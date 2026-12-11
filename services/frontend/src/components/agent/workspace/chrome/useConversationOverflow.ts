import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useConversationOverflow(chats: readonly { id: string }[]) {
  const chatTabsRef = useRef<HTMLDivElement>(null)
  const overflowRef = useRef<HTMLDivElement>(null)
  const overflowTriggerRef = useRef<HTMLButtonElement>(null)
  const [hiddenChatIds, setHiddenChatIds] = useState<string[]>([])
  const [overflowOpen, setOverflowOpen] = useState(false)
  const binding = useRef<{ root: HTMLDivElement; ids: string; dispose: () => void } | null>(null)
  // Pane arbitration can replace the strip without changing the conversations.
  // Rebind only when the committed strip or conversation identities change.
  useLayoutEffect(() => {
    const root = chatTabsRef.current
    const ids = JSON.stringify(chats.map(chat => chat.id))
    if (binding.current?.root === root && binding.current.ids === ids) return
    binding.current?.dispose()
    binding.current = null
    if (!root) return
    const measure = () => {
      const bounds = root.getBoundingClientRect()
      const hidden = Array.from(root.querySelectorAll<HTMLElement>('.chat-tab-group[data-chat-id]')).slice(0, chats.length)
        .filter((node) => { const rect = node.getBoundingClientRect(); return rect.left < bounds.left - 1 || rect.right > bounds.right + 1 })
        .map((node) => node.dataset.chatId || '')
        .filter(Boolean)
      setHiddenChatIds((current) => current.length === hidden.length && current.every((id, index) => id === hidden[index]) ? current : hidden)
    }
    // Measure before paint; background/blocked animation frames must not hide overflow.
    measure()
    const ResizeObserverCtor = window.ResizeObserver
    if (ResizeObserverCtor) {
      const observer = new ResizeObserverCtor(measure)
      observer.observe(root)
      Array.from(root.children).forEach((child) => observer.observe(child))
      binding.current = { root, ids, dispose: () => observer.disconnect() }
      return
    }
    window.addEventListener('resize', measure)
    binding.current = { root, ids, dispose: () => window.removeEventListener('resize', measure) }
  })
  useLayoutEffect(() => () => { binding.current?.dispose(); binding.current = null }, [])
  useEffect(() => {
    if (!overflowOpen) return
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !overflowRef.current?.contains(event.target)) setOverflowOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOverflowOpen(false)
      overflowTriggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape) }
  }, [overflowOpen])
  useEffect(() => { if (!hiddenChatIds.length) setOverflowOpen(false) }, [hiddenChatIds.length])
  return { chatTabsRef, overflowRef, overflowTriggerRef, hiddenChatIds, setHiddenChatIds, overflowOpen, setOverflowOpen }
}
