import { open } from 'node:fs/promises'
import { constants } from 'node:fs'
import { noLinks, MAX_BYTES } from './paths.mjs'

/** Stream bounded metadata lines, skipping oversized rows without joining their fragments. */
export async function* metadataLines(file) {
  try { await noLinks(file) } catch (error) { if (error.code === 'ENOENT') return; throw error }
  const fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await fd.stat()
    if (!info.isFile() || info.size > MAX_BYTES) throw new Error('Metadados de título CLI indisponíveis ou demasiado grandes.')
    if (!info.size) return
    let pending = '', oversized = false
    const decoder = new TextDecoder()
    for await (const chunk of fd.createReadStream({ autoClose: false, highWaterMark: 65536, start: 0, end: info.size - 1 })) {
      const lines = decoder.decode(chunk, { stream: true }).split('\n')
      for (let index = 0; index < lines.length; index++) {
        if (!oversized) {
          pending += lines[index]
          if (pending.length > 65536) { pending = ''; oversized = true }
        }
        if (index < lines.length - 1) {
          if (!oversized) yield pending
          pending = ''; oversized = false
        }
      }
    }
    if (!oversized) yield pending + decoder.decode()
  } finally { await fd.close() }
}
