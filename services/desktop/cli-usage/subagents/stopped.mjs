import { open, stat } from 'node:fs/promises'
import { constants } from 'node:fs'

const MARKER = 'Successfully stopped task: '
const CHUNK = 4 * 1024 * 1024
const MAX_SCAN = 256 * 1024 * 1024
const known = new Map()

/**
 * Os subagentes que o utilizador parou (TaskStop): o histórico principal regista «Successfully stopped task: <id>», mas
 * a leitura normal só vê o início e o fim de um histórico grande, e o registo pode estar no meio. Esta leitura percorre o
 * ficheiro uma vez e, depois, só o que foi acrescentado (a memória é pelo identificador e tamanho do ficheiro).
 */
export async function stoppedTasks(file) {
  let fd
  try { fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK) } catch { return new Map() }
  try {
    const info = await fd.stat()
    let entry = known.get(file)
    if (!entry || entry.ino !== info.ino || info.size < entry.size) entry = { ino: info.ino, size: 0, ids: new Map(), carry: '' }
    let at = Math.max(entry.size, info.size - MAX_SCAN)
    const end = info.size
    while (at < end) {
      const buffer = Buffer.alloc(Math.min(CHUNK, end - at))
      const { bytesRead } = await fd.read(buffer, 0, buffer.length, at)
      if (bytesRead === 0) break
      at += bytesRead
      const lines = (entry.carry + buffer.subarray(0, bytesRead).toString('utf8')).split('\n')
      entry.carry = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.includes(MARKER)) continue
        try {
          const row = JSON.parse(line)
          const id = row.toolUseResult?.task_id
          if (id && row.toolUseResult?.task_type === 'local_agent' && String(row.toolUseResult.message || '').startsWith(MARKER)) entry.ids.set(id, row.timestamp || '')
        } catch { /* uma linha que não é um registo completo */ }
      }
    }
    entry.size = end
    known.set(file, entry)
    return entry.ids
  } finally { await fd.close() }
}
