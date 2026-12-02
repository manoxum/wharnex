import { parentPort, workerData } from 'node:worker_threads'
import { readSessionMetadata } from './metadata.mjs'
import { transferCodexSession } from './transfer.mjs'

try {
  const operation = workerData.operation === 'metadata' ? readSessionMetadata : transferCodexSession
  const value = await operation(workerData.request, { home: workerData.home, env: workerData.env })
  parentPort.postMessage({ ok: true, value })
} catch (error) {
  parentPort.postMessage({ ok: false, message: error instanceof Error ? error.message : 'Transferência Codex indisponível.' })
}
