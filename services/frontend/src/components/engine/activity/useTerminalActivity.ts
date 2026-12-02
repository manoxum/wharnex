import { useEffect, useMemo, useRef } from 'react'
import { createCliActivityReader, ownCliActivity } from '../../../lib/engine/activity'
import type { CliEngine } from '../../../lib/engine'

/** A mounted PTY generation owns its chat's signal; late callbacks cannot alter a replacement. */
export function useTerminalActivity(chatId: string, engine: CliEngine, generation: number, onSessionHint?: (hint: string) => void) {
  const sessionHint = useRef(onSessionHint)
  sessionHint.current = onSessionHint
  const owner = useMemo(() => ({ current: undefined as ReturnType<typeof ownCliActivity> | undefined }), [chatId, generation])
  useEffect(() => {
    owner.current = ownCliActivity(chatId)
    return () => { owner.current?.dispose(); owner.current = undefined }
  }, [chatId, owner])
  return useMemo(() => ({
    output: createCliActivityReader(engine, (state) => owner.current?.report(state), (hint) => { if (owner.current) sessionHint.current?.(hint) }),
    closed: () => owner.current?.report('idle'),
  }), [engine, owner])
}
