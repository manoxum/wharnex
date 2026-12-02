import { codexSessionTitle } from './sessionTitle'
import type { CliEngine } from '../contracts'

export type CliActivity = 'unknown' | 'working' | 'blocked' | 'idle'

/** Only terminal lifecycle metadata is interpreted; visible CLI/model prose is never inspected. */
export function createCliActivityReader(engine: CliEngine, report: (activity: CliActivity) => void, onSessionHint?: (hint: string) => void) {
  let pending = '', previousHint = ''
  return (chunk: string) => {
    let latest: CliActivity | undefined
    let sessionHint: string | undefined
    for (const character of chunk) {
      if (!pending) { if (character === '\x1b') pending = character; continue }
      pending += character
      if (pending.length === 2 && character !== ']') { pending = character === '\x1b' ? character : ''; continue }
      if (pending.endsWith('\x07') || pending.endsWith('\x1b\\')) {
        const payload = pending.slice(2, pending.endsWith('\x07') ? -1 : -2)
        const native = engine === 'codex' ? codexSessionTitle(payload) : undefined
        if (native) sessionHint = native.hint
        const state = lifecycleState(engine, native?.status || payload)
        if (state) latest = state
        pending = ''
      } else if (pending.length > 1024) pending = ''
    }
    // A reconnect can replay several transitions in one frame. Publish only its final state.
    if (latest) report(latest)
    if (sessionHint && sessionHint !== previousHint) { previousHint = sessionHint; onSessionHint?.(sessionHint) }
  }
}

function lifecycleState(engine: CliEngine, payload: string): CliActivity | undefined {
  if (payload === '2;WHARNEX:idle') return 'idle' // Shell return / Claude turn hook.
  if (engine === 'claude') {
    if (payload === '2;WHARNEX:working') return 'working'
    return
  }
  if (/^7501;state=/.test(payload)) {
    const fields = payload.slice(5).split(':')
    if (!fields.includes('app=codex')) return
    const state = fields[0].slice(6)
    if (state === 'working' || state === 'blocked') return state
    if (['idle', 'done', 'error'].includes(state)) return 'idle'
    return
  }
  // Codex's status-only title also supports CLI releases preceding OSC 7501.
  if (/^[02];(?:Working|Thinking|Waiting)$/.test(payload)) return 'working'
  if (/^[02];(?:Ready|Starting)$/.test(payload)) return 'idle'
}
