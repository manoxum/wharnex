import { traceRecovery } from './recovery/trace.mjs'
import { createSubagentReader } from '../subagents/reader.mjs'
import { Worker } from 'node:worker_threads'
import os from 'node:os'

const workerUrl = new URL('./worker.mjs', import.meta.url)
const profileEnv = (env) => ({ CODEX_HOME: env.CODEX_HOME, CODEX_SQLITE_HOME: env.CODEX_SQLITE_HOME, CLAUDE_CONFIG_DIR: env.CLAUDE_CONFIG_DIR })

/** Keep native SQLite locks and bounded history reads off the Desktop event loop. */
function runSessionWorker(operation, request, { home = os.homedir(), env = process.env } = {}) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(workerUrl, { workerData: { operation, request, home, env: profileEnv(env) } })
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

/**
 * Every open CLI chat polls its session metadata every few seconds. A Worker per poll booted a V8 isolate and
 * reloaded SQLite each time (≈180 ms of CPU per read, several reads per second), so one resident reader serves
 * them all; it is retired after a quiet minute and replaced when a read overruns its deadline.
 */
export function createSessionMetadataReader(options = {}) {
  return createSubagentReader({
    timeoutMs: 30_000, workerUrl,
    timeoutMessage: 'A leitura dos metadados da sessão CLI excedeu o tempo disponível.',
    interruptedMessage: 'A leitura dos metadados da sessão CLI foi interrompida.',
    ...options,
  })
}
const metadataReader = createSessionMetadataReader()

export const transferCodexSession = (request, options) => runSessionWorker('transfer', request, options)
export const readSessionMetadata = (request, { home = os.homedir(), env = process.env, reader = metadataReader } = {}) =>
  traceRecovery(request, () => reader.read(request, { home, env: profileEnv(env) }))
