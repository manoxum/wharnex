import { UUID } from '../session-transfer/index.mjs'
import { createSubagentReader } from './reader.mjs'

const reader = createSubagentReader()
export function readNativeSubagents(request) { return reader.read(request) }

/**
 * Polls repeat the same outcome every few seconds; only a changed outcome per session/view is worth a durable
 * operational-log row. The memory of last outcomes is bounded by clearing it when it grows past its cap.
 */
const MAX_REMEMBERED = 256
const lastOutcome = new Map()
export function shouldRecord(key, outcome, memory = lastOutcome) {
  if (memory.get(key) === outcome) return false
  if (memory.size >= MAX_REMEMBERED && !memory.has(key)) memory.clear()
  memory.set(key, outcome)
  return true
}
function record(request, status, count = 0) {
  try {
    const engine = ['codex', 'claude'].includes(request?.engine) ? request.engine : 'unknown'
    const session = typeof request?.sessionId === 'string' && UUID.test(request.sessionId) ? request.sessionId : 'unknown'
    const operation = request?.workOnly ? 'work' : request?.agentId ? 'transcript' : 'list'
    if (!shouldRecord(`${engine}:${session}:${operation}`, `${status}:${count}`)) return
    console.debug(`[cli-subagents] session=${session} engine=${engine} operation=${operation} status=${status} count=${count}`)
  } catch { /* Operational recording cannot interrupt a native read. */ }
}
export function registerSubagentIPC({ ipcMain, trustedSender }) {
  ipcMain.handle('wharnex:cli-usage:subagents', async (event, request) => {
    trustedSender(event)
    try { const result = await readNativeSubagents(request); record(request, 'read', result.agents.length); return result }
    catch (error) { record(request, 'unavailable'); throw error }
  })
}
