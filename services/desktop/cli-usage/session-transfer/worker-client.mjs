import { traceRecovery } from './recovery/trace.mjs'
import { Worker } from 'node:worker_threads'
import os from 'node:os'

/** Keep native SQLite locks and bounded history reads off the Desktop event loop. */
function runSessionWorker(operation, request, { home = os.homedir(), env = process.env } = {}) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
      workerData: { operation, request, home, env: { CODEX_HOME: env.CODEX_HOME, CODEX_SQLITE_HOME: env.CODEX_SQLITE_HOME, CLAUDE_CONFIG_DIR: env.CLAUDE_CONFIG_DIR } },
    })
    let settled = false
    const finish = (callback, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      callback(value)
    }
    const timer = setTimeout(() => {
      finish(reject, new Error('A transferência da conversa Codex excedeu o tempo disponível. A conta não foi alterada.'))
      void worker.terminate()
    }, 30_000)
    worker.once('message', (result) => result.ok ? finish(resolve, result.value) : finish(reject, new Error(result.message)))
    worker.once('error', () => finish(reject, new Error('Não foi possível transferir a conversa Codex.')))
    worker.once('exit', () => finish(reject, new Error('A transferência da conversa Codex foi interrompida.')))
  })
}

export const transferCodexSession = (request, options) => runSessionWorker('transfer', request, options)
export const readSessionMetadata = (request, options) => traceRecovery(request, () => runSessionWorker('metadata', request, options))
