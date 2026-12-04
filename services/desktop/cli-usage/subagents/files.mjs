import { open, readdir } from 'node:fs/promises'
import { constants } from 'node:fs'
import { zstdDecompressSync } from 'node:zlib'
import path from 'node:path'
import { noLinks } from '../session-transfer/index.mjs'

const MAX_FILE = 64 * 1024 * 1024
const TAIL = 512 * 1024
// Chats poll their transcripts every few seconds while most of them sit idle. A parse is reused while the open file
// keeps its identity, size and mtime (an append always changes the size), bounded by the raw bytes it came from.
const PARSED_BYTES = 16 * 1024 * 1024
const parsed = new Map()
let parsedBytes = 0
function remember(file, key, bytes, value) {
  const previous = parsed.get(file)
  if (previous) { parsed.delete(file); parsedBytes -= previous.bytes }
  if (bytes > PARSED_BYTES / 4) return value
  parsed.set(file, { key, bytes, value }); parsedBytes += bytes
  for (const [oldest, entry] of parsed) {
    if (parsedBytes <= PARSED_BYTES) break
    parsed.delete(oldest); parsedBytes -= entry.bytes
  }
  return value
}
/** Read bounded ends, ignoring a partially-written final record. Never follow profile symlinks. */
export async function records(file, optional = false) {
  try { await noLinks(file) } catch (error) { if (optional && error.code === 'ENOENT') return { rows: [], truncated: false }; throw error }
  const fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await fd.stat()
    if (!info.isFile() || info.size > MAX_FILE) throw new Error('Histórico do subagente indisponível ou demasiado grande.')
    const key = `${info.dev}:${info.ino}:${info.size}:${info.mtimeMs}`
    const cached = parsed.get(file)
    if (cached?.key === key) { parsed.delete(file); parsed.set(file, cached); return cached.value }
    let raw, truncated = false
    if (file.endsWith('.zst')) {
      if (info.size > TAIL) throw new Error('Segmento comprimido demasiado grande.')
      raw = zstdDecompressSync(await fd.readFile(), { maxOutputLength: 8 * TAIL })
      truncated = raw.length > TAIL
      if (truncated) raw = Buffer.concat([raw.subarray(0, 65536), Buffer.from('\n'), raw.subarray(-TAIL)])
    } else {
      const starts = info.size > TAIL ? [0, info.size - TAIL] : [0]
      truncated = starts.length > 1
      const chunks = []
      for (const start of starts) {
        const buffer = Buffer.alloc(Math.min(start === 0 && truncated ? 65536 : TAIL, info.size - start))
        const { bytesRead } = await fd.read(buffer, 0, buffer.length, start)
        chunks.push(buffer.subarray(0, bytesRead))
      }
      raw = Buffer.concat(chunks.flatMap((chunk) => [chunk, Buffer.from('\n')]))
    }
    const text = raw.toString('utf8')
    if (raw.length <= 65536) {
      try { const item = JSON.parse(text); if (item && typeof item === 'object' && !Array.isArray(item)) return remember(file, key, raw.length, { rows: [item], truncated }) } catch { /* JSONL contains more than one record. */ }
    }
    return remember(file, key, raw.length, { rows: text.split('\n').flatMap((line) => {
      try { const item = JSON.parse(line); return item && typeof item === 'object' && !Array.isArray(item) ? [item] : [] }
      catch { return [] }
    }), truncated })
  } finally { await fd.close() }
}
export async function entries(directory, optional = false) {
  try { await noLinks(directory); return await readdir(directory, { withFileTypes: true }) }
  catch (error) { if (optional && error.code === 'ENOENT') return []; throw error }
}
export function contained(root, file) {
  const relative = path.relative(root, file)
  if (path.isAbsolute(relative) || relative.split(path.sep).includes('..')) throw new Error('Histórico fora da sessão selecionada.')
  return file
}
