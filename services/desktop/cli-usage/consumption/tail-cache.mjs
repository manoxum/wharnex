import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { noLinks } from '../session-transfer/paths.mjs'

/** Cache only the caller's projected metadata, never the source transcript. */
export function createTailMetadataReader(project, { maxEntries = 600, tailBytes = 256 * 1024, ttl = 60000 } = {}) {
  const cache = new Map()
  return async (file) => {
    await noLinks(file)
    const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const info = await handle.stat()
      if (!info.isFile()) throw new Error('Histórico CLI inválido.')
      const signature = [info.dev, info.ino, info.size, info.mtimeMs, info.ctimeMs].join(':')
      const remembered = cache.get(file)
      if (remembered?.signature === signature && Date.now() - remembered.at < ttl) {
        cache.delete(file)
        cache.set(file, remembered)
        return remembered.value
      }
      const length = Math.min(info.size, tailBytes)
      const buffer = Buffer.alloc(length)
      const { bytesRead } = await handle.read(buffer, 0, length, info.size - length)
      const value = project(buffer.subarray(0, bytesRead).toString('utf8'))
      const after = await handle.stat()
      if (after.size === info.size && after.mtimeMs === info.mtimeMs && after.ctimeMs === info.ctimeMs) {
        cache.delete(file)
        cache.set(file, { signature, at: Date.now(), value })
        while (cache.size > maxEntries) cache.delete(cache.keys().next().value)
      }
      return value
    } finally { await handle.close() }
  }
}
