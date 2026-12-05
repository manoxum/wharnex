import { useEffect, useState } from 'react'

export function useConversationTabMenu() {
  const [chatTabMenu, setChatTabMenu] = useState<{ chatId: string; x: number; y: number }>()
  useEffect(() => {
    if (!chatTabMenu) return
    const close = () => setChatTabMenu(undefined)
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape) }
  }, [chatTabMenu])
  return { chatTabMenu, setChatTabMenu }
}
