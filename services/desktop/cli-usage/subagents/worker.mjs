import { parentPort, workerData } from 'node:worker_threads'
import { readSubagents } from './read.mjs'
try {
  parentPort.postMessage({ ok: true, value: await readSubagents(workerData.request, workerData.options) })
} catch {
  parentPort.postMessage({ ok: false, message: 'Não foi possível ler os subagentes desta sessão. Confirme que a CLI já gravou o histórico e que o perfil está acessível.' })
}
