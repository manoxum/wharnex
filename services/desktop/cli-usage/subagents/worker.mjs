import { parentPort, workerData } from 'node:worker_threads'
import { readSubagents } from './read.mjs'

const FAILURE = 'Não foi possível ler os subagentes desta sessão. Confirme que a CLI já gravou o histórico e que o perfil está acessível.'
const answer = async (request, options) => {
  try { return { ok: true, value: await readSubagents(request, options) } }
  catch { return { ok: false, message: FAILURE } }
}
// A Desktop still running the per-read spawner (loaded before an in-place update) passes its one request as
// workerData and expects one reply. This file is re-read on every spawn, so both protocols must keep working
// until that Desktop restarts; otherwise every read waits out its deadline.
if (workerData?.request !== undefined) parentPort.postMessage(await answer(workerData.request, workerData.options))
/** One resident reader serves every poll; each message carries its own correlation id. */
else parentPort.on('message', async ({ id, request, options }) => parentPort.postMessage({ id, ...(await answer(request, options)) }))
