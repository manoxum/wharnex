import { open } from 'node:fs/promises'
import { localDay } from '../homes.mjs'

const CHUNK = 1024 * 1024
const NEWLINE = 10
const USAGE = Buffer.from('"usage"')
const TAIL_BYTES = 64

/** Tokens spent by one assistant message; cache reads are reported apart because they are cheap. */
export function messageTokens(usage) {
  const number = (value) => Number.isFinite(value) ? value : 0
  return { tokens: number(usage?.input_tokens) + number(usage?.output_tokens) + number(usage?.cache_creation_input_tokens), cacheRead: number(usage?.cache_read_input_tokens) }
}

function messageOf(line) {
  let entry
  try { entry = JSON.parse(line) } catch { return undefined }
  const at = Date.parse(entry?.timestamp)
  const usage = entry?.message?.usage
  if (!usage || !Number.isFinite(at)) return undefined
  return { id: entry.message.id, at, day: localDay(at), ...messageTokens(usage) }
}

/** Messages of the complete lines in `buffer`; only lines that mention a usage are decoded. */
function messagesIn(buffer) {
  const found = []
  for (let hit = buffer.indexOf(USAGE); hit !== -1;) {
    const start = hit === 0 ? 0 : buffer.lastIndexOf(NEWLINE, hit) + 1
    const newline = buffer.indexOf(NEWLINE, hit)
    const end = newline === -1 ? buffer.length : newline
    const message = messageOf(buffer.toString('utf8', start, end))
    if (message) found.push(message)
    hit = buffer.indexOf(USAGE, end)
  }
  return found
}

async function readRange(handle, start, end) {
  const buffer = Buffer.allocUnsafe(end - start)
  const { bytesRead } = await handle.read(buffer, 0, buffer.length, start)
  return buffer.subarray(0, bytesRead)
}

async function continues(handle, known, info) {
  if (!known || known.ino !== info.ino || known.dev !== info.dev || info.size < known.offset) return false
  return (await readRange(handle, known.offset - known.tail.length, known.offset)).equals(known.tail)
}

/**
 * Transcripts are append-only and add up to gigabytes, while the meters ask for their totals every few seconds. Each
 * file is therefore read once and then only from where the last read ended; what is kept is the numbers and the id of
 * each message, never its text. A file that was replaced, shortened or rewritten is read again from the start.
 */
export function createClaudeTranscripts() {
  const files = new Map()

  async function messages(file, info) {
    const cached = files.get(file)
    if (cached && cached.ino === info.ino && cached.dev === info.dev && cached.size === info.size && cached.mtimeMs === info.mtimeMs) return cached.messages
    const handle = await open(file, 'r')
    try {
      const known = await continues(handle, cached, info) ? cached : undefined
      const fresh = []
      let offset = known?.offset ?? 0, position = offset, pending = Buffer.alloc(0)
      while (position < info.size) {
        const chunk = await readRange(handle, position, Math.min(position + CHUNK, info.size))
        if (!chunk.length) break
        position += chunk.length
        pending = pending.length ? Buffer.concat([pending, chunk]) : chunk
        const complete = pending.lastIndexOf(NEWLINE) + 1
        fresh.push(...messagesIn(pending.subarray(0, complete)))
        pending = pending.subarray(complete)
        offset += complete
      }
      // A last record without its newline counts once it is whole; a half-written one is read again next time.
      const last = pending.includes(USAGE) ? messageOf(pending.toString('utf8')) : undefined
      if (last) { fresh.push(last); offset += pending.length }
      const seen = new Set(known?.messages.map((message) => message.id))
      const added = fresh.filter(({ id }) => !id || (!seen.has(id) && seen.add(id)))
      const all = known ? [...known.messages, ...added] : added
      const tail = Buffer.from(await readRange(handle, Math.max(0, offset - TAIL_BYTES), offset))
      files.set(file, { ino: info.ino, dev: info.dev, size: info.size, mtimeMs: info.mtimeMs, offset, tail, messages: all })
      return all
    } finally { await handle.close() }
  }

  /** Forget the files under `root` that the last pass did not use. */
  function retain(root, used) {
    for (const file of files.keys()) if (file.startsWith(root) && !used.has(file)) files.delete(file)
  }

  return { messages, retain }
}
