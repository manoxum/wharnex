import { useLayoutEffect, useRef, useState } from 'react'
import { boundedAgentChatWidth } from '../../../../lib/agent/runtime/agentLayout'
import { desktopWindowScope } from '../../../../lib/project/context/projectBindings'

const LEGACY_WIDTH_KEY = 'whx.agent.chat-width'
const MIGRATION_KEY = 'whx.agent.chat-width.scoped-v1'

function storageKey() { return `${LEGACY_WIDTH_KEY}:${desktopWindowScope()}` }

function loadPreferredWidth() {
  try {
    const scoped = Number(localStorage.getItem(storageKey())) || 0
    if (scoped) return scoped
    if (localStorage.getItem(MIGRATION_KEY) === '1') return 0
    const legacy = Number(localStorage.getItem(LEGACY_WIDTH_KEY)) || 0
    localStorage.setItem(MIGRATION_KEY, '1')
    localStorage.removeItem(LEGACY_WIDTH_KEY)
    if (legacy) localStorage.setItem(storageKey(), String(legacy))
    return legacy
  } catch { return 0 }
}

export function useAgentPaneLayout(deskChrome: boolean, requestedSinglePane: boolean) {
  const workspaceRef = useRef<HTMLElement>(null)
  const [workspaceWidth, setWorkspaceWidth] = useState(0)
  const [preferredWidth, setPreferredWidth] = useState(loadPreferredWidth)
  useLayoutEffect(() => {
    const root = workspaceRef.current
    if (!root) return
    const measure = () => setWorkspaceWidth(root.getBoundingClientRect().width)
    measure()
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(measure)
      observer.observe(root)
      return () => observer.disconnect()
    }
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const singlePane = requestedSinglePane || (deskChrome && (workspaceWidth || window.innerWidth) <= 820)
  const boundedWidth = preferredWidth && boundedAgentChatWidth(preferredWidth, workspaceWidth)
  const chatWidth = !singlePane && (boundedWidth || (!workspaceWidth && preferredWidth))
  const chatColumn = chatWidth ? `${chatWidth}px` : deskChrome ? 'calc((100% - 6px) * 0.55)' : undefined

  const resizeChat = (width: number) => {
    setPreferredWidth(width)
    try { localStorage.setItem(storageKey(), String(width)) } catch { /* best effort */ }
  }
  return { workspaceRef, singlePane, chatColumn, resizeChat }
}
