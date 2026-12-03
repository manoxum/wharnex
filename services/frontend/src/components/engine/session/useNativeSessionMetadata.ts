import { useEffect, useRef, useState } from 'react'
import { desktopBridge } from '../../../lib/desktop/bridge/desktop'
import type { CliEngine } from '../../../lib/engine'
import { useCliActivity } from '../../../lib/engine/activity'

export type NativeSessionMetadata = { session_id: string; title: string }
export function useNativeSessionMetadata({ chatId, engine, accountId, projectPath, sessionId, pinned, onMetadata, discoverActive = false }: {
  chatId: string; engine: CliEngine; accountId: string; projectPath: string; sessionId?: string; pinned: boolean; discoverActive?: boolean
  onMetadata?: (metadata: NativeSessionMetadata) => void
}) {
  const [hint, setHint] = useState('')
  const callback = useRef(onMetadata)
  callback.current = onMetadata
  const activity = useCliActivity(chatId)
  useEffect(() => {
    const read = desktopBridge()?.cliUsage?.sessionMetadata
    const exactId = engine === 'claude' || pinned ? sessionId : undefined
    if (!read || !callback.current || (!exactId && (pinned || (!hint && !discoverActive)))) return
    let alive = true, pending = false, previous = ''
    const refresh = async () => {
      if (pending) return
      pending = true
      try {
        const result = await read({ engine, accountId, projectPath,
          ...(exactId ? { sessionId: exactId } : {}), ...(hint ? { sessionHint: hint } : {}), ...(engine === 'codex' && !pinned && !hint && discoverActive ? { discoverActive: true as const } : {}),
        })
        if (!alive || !result || !/^[0-9a-f-]{36}$/i.test(result.session_id) || (exactId && result.session_id !== exactId)) return
        const key = JSON.stringify(result)
        if (key !== previous) { previous = key; callback.current?.(result) }
      } catch { /* Metadata is advisory and cannot interrupt the native CLI. */ }
      finally { pending = false }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 5000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [chatId, engine, accountId, projectPath, sessionId, pinned, hint, activity, discoverActive])
  return setHint
}
