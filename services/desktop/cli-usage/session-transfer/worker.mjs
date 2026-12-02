import { parentPort, workerData } from 'node:worker_threads'
import { transferCodexSession } from './transfer.mjs'

try {
  const value = await transferCodexSession(workerData.request, { home: workerData.home, env: workerData.env })
  parentPort.postMessage({ ok: true, value })
} catch (error) {
  parentPort.postMessage({ ok: false, message: error instanceof Error ? error.message : 'Transferência Codex indisponível.' })
}
