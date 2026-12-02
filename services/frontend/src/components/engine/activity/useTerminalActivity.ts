import { useEffect, useMemo, useRef } from 'react'
import { createCliActivityReader, ownCliActivity } from '../../../lib/engine/activity'
import type { CliEngine } from '../../../lib/engine'

/** A mounted PTY generation owns its chat's signal; late callbacks cannot alter a replacement. */
export function useTerminalActivity(chatId: string, engine: CliEngine, generation: number, onSessionHint?: (hint: string) => void) {
  const sessionHint = useRef(onSessionHint)
  sessionHint.current = onSessionHint
  const owner = useMemo(() => ({ current: undefined as ReturnType<typeof ownCliActivity> | undefined, nativeSeen: false, liveAt: 0 }), [chatId, generation])
  useEffect(() => {
    owner.current = ownCliActivity(chatId)
    return () => { owner.current?.dispose(); owner.current = undefined }
  }, [chatId, owner])
  return useMemo(() => ({
    output: createCliActivityReader(engine, (state) => { owner.liveAt = Date.now(); owner.current?.report(state) }, (hint) => { if (owner.current) sessionHint.current?.(hint) }),
    native: (state: 'unknown' | 'working' | 'idle', at: string, proof: boolean) => {
      const timestamp = Date.parse(at)
      if (state === 'unknown' || !Number.isFinite(timestamp) || (timestamp < owner.liveAt && (owner.nativeSeen || !proof))) return
      owner.nativeSeen = true; owner.current?.report(state)
    },
    closed: () => { owner.liveAt = Date.now(); owner.nativeSeen = true; owner.current?.report('idle') },
  }), [engine, owner])
}
