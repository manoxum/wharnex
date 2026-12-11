import { Worker } from 'node:worker_threads'

/**
 * Renderer polls read native subagent state every few seconds per CLI chat. A Worker thread per read booted a
 * whole V8 isolate each time (≈1/s with a few CLI chats open), so one resident reader now serves every read
 * and is retired after a quiet minute. A read that overruns its deadline retires the reader it ran on, so a
 * stuck parse can never block later reads; the next read starts a fresh one.
 */
const TIMEOUT_MS = 10_000
const IDLE_MS = 60_000
const TIMEOUT = 'A leitura dos subagentes excedeu o tempo disponível.'
const INTERRUPTED = 'A leitura dos subagentes foi interrompida.'

export function createSubagentReader({ timeoutMs = TIMEOUT_MS, idleMs = IDLE_MS, workerUrl = new URL('./worker.mjs', import.meta.url), timeoutMessage = TIMEOUT, interruptedMessage = INTERRUPTED } = {}) {
  const pending = new Map()
  let worker = null, nextId = 0, idleTimer = null, spawned = 0
  const settle = (id, callback, value) => {
    const entry = pending.get(id)
    if (!entry) return
    pending.delete(id); clearTimeout(entry.timer); callback(entry, value)
  }
  const retire = (target, message) => {
    if (worker === target) worker = null
    for (const [id, entry] of pending) if (entry.worker === target) settle(id, (item) => item.reject(new Error(message)))
    void target.terminate()
  }
  const scheduleIdle = () => {
    clearTimeout(idleTimer)
    if (!worker || pending.size) return
    const target = worker
    idleTimer = setTimeout(() => { if (worker === target && !pending.size) retire(target, interruptedMessage) }, idleMs)
    idleTimer.unref?.()
  }
  const spawn = () => {
    const target = new Worker(workerUrl)
    spawned += 1
    target.on('message', ({ id, ok, value, message }) => {
      settle(id, (entry) => ok ? entry.resolve(value) : entry.reject(new Error(message)))
      scheduleIdle()
    })
    target.once('error', () => retire(target, interruptedMessage))
    target.once('exit', () => retire(target, interruptedMessage))
    target.unref()
    return target
  }
  const read = (request, options) => new Promise((resolve, reject) => {
    clearTimeout(idleTimer)
    worker ??= spawn()
    const target = worker, id = ++nextId
    const timer = setTimeout(() => retire(target, timeoutMessage), timeoutMs)
    pending.set(id, { worker: target, resolve, reject, timer })
    target.postMessage(options === undefined ? { id, request } : { id, request, options })
  })
  const close = async () => { clearTimeout(idleTimer); if (worker) retire(worker, interruptedMessage) }
  return { read, close, stats: () => ({ spawned, pending: pending.size, resident: Boolean(worker) }) }
}
