import { parentPort, workerData } from 'node:worker_threads'
import { readSessionMetadata } from './metadata.mjs'
import { transferCodexSession } from './transfer.mjs'

const FAILURE = 'Transferência Codex indisponível.'
const answer = async (operation, request, options) => {
  try { return { ok: true, value: await operation(request, options) } }
  catch (error) { return { ok: false, message: error instanceof Error ? error.message : FAILURE } }
}
// One-shot protocol: a transfer, or a metadata read asked by a Desktop loaded before the resident reader existed.
// This file is re-read on every spawn, so that Desktop keeps being answered until it restarts.
if (workerData?.operation !== undefined) {
  const operation = workerData.operation === 'metadata' ? readSessionMetadata : transferCodexSession
  parentPort.postMessage(await answer(operation, workerData.request, { home: workerData.home, env: workerData.env }))
}
/** Resident protocol: every chat polls its metadata; one reader keeps the title resume points between polls. */
else parentPort.on('message', async ({ id, request, options }) => parentPort.postMessage({ id, ...(await answer(readSessionMetadata, request, options)) }))
