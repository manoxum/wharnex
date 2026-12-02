import { Worker } from 'node:worker_threads'
import { UUID } from '../session-transfer/index.mjs'

export function readNativeSubagents(request) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { request } })
    let done = false
    const finish = (callback, value) => { if (!done) { done = true; clearTimeout(timer); callback(value); void worker.terminate() } }
    const timer = setTimeout(() => finish(reject, new Error('A leitura dos subagentes excedeu o tempo disponível.')), 10_000)
    worker.once('message', (result) => result.ok ? finish(resolve, result.value) : finish(reject, new Error(result.message)))
    worker.once('error', () => finish(reject, new Error('A leitura dos subagentes foi interrompida.')))
    worker.once('exit', () => finish(reject, new Error('A leitura dos subagentes foi interrompida.')))
  })
}
function record(request, status, count = 0) {
  try {
    const engine = ['codex', 'claude'].includes(request?.engine) ? request.engine : 'unknown'
    const session = typeof request?.sessionId === 'string' && UUID.test(request.sessionId) ? request.sessionId : 'unknown'
    console.debug(`[cli-subagents] session=${session} engine=${engine} operation=${request?.workOnly ? 'work' : request?.agentId ? 'transcript' : 'list'} status=${status} count=${count}`)
  } catch { /* Operational recording cannot interrupt a native read. */ }
}
export function registerSubagentIPC({ ipcMain, trustedSender }) {
  ipcMain.handle('wharnex:cli-usage:subagents', async (event, request) => {
    trustedSender(event)
    try { const result = await readNativeSubagents(request); record(request, 'read', result.agents.length); return result }
    catch (error) { record(request, 'unavailable'); throw error }
  })
}
