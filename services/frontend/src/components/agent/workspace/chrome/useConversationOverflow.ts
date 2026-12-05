import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useConversationOverflow(chats: readonly { id: string }[]) {
  const chatTabsRef = useRef<HTMLDivElement>(null)
  const overflowRef = useRef<HTMLDivElement>(null)
  const overflowTriggerRef = useRef<HTMLButtonElement>(null)
  const [hiddenChatIds, setHiddenChatIds] = useState<string[]>([])
  const [overflowOpen, setOverflowOpen] = useState(false)
  useLayoutEffect(() => {
    const root = chatTabsRef.current
    if (!root) return
    const measure = () => {
      const bounds = root.getBoundingClientRect()
      const hidden = Array.from(root.querySelectorAll<HTMLElement>('.chat-tab-group[data-chat-id]'))
        .filter((node) => { const rect = node.getBoundingClientRect(); return rect.left < bounds.left - 1 || rect.right > bounds.right + 1 })
        .map((node) => node.dataset.chatId || '')
        .filter(Boolean)
      setHiddenChatIds((current) => current.length === hidden.length && current.every((id, index) => id === hidden[index]) ? current : hidden)
    }
    const frame = window.requestAnimationFrame(measure)
    const ResizeObserverCtor = window.ResizeObserver
    if (ResizeObserverCtor) {
      const observer = new ResizeObserverCtor(measure)
      observer.observe(root)
      Array.from(root.children).forEach((child) => observer.observe(child))
      return () => { window.cancelAnimationFrame(frame); observer.disconnect() }
    }
    window.addEventListener('resize', measure)
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('resize', measure) }
  }, [chats])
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
