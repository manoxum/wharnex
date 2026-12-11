import { open } from 'node:fs/promises'
import { constants } from 'node:fs'
import { noLinks, MAX_BYTES } from './paths.mjs'

const types = new Set(['custom-title', 'ai-title', 'summary'])
const clean = (value) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 200) : ''
const NEEDLES = ['"custom-title"', '"ai-title"', '"summary"'].map((text) => Buffer.from(text))
const NEWLINE = 10
const MAX_LINE = 65536
// A UTF-16 unit never needs more than three UTF-8 bytes, so a longer line is over MAX_LINE characters for sure.
const MAX_LINE_BYTES = MAX_LINE * 4
const CHUNK = 1024 * 1024
const TAIL = 64
const MAX_REMEMBERED = 64
const EMPTY = Buffer.alloc(0)
const remembered = new Map()

function apply(line, sessionId, titles) {
  if (line.length > MAX_LINE || !/"type"\s*:\s*"(?:custom-title|ai-title|summary)"/.test(line)) return
  try {
    const row = JSON.parse(line)
    if (!types.has(row.type) || (row.sessionId && row.sessionId !== sessionId)) return
    for (const field of ['customTitle', 'aiTitle', 'summary']) if (typeof row[field] === 'string') titles[field] = clean(row[field])
  } catch { /* An incomplete native metadata record is retried next poll. */ }
}

/** Only lines carrying a title marker are decoded; everything else is skipped as raw bytes. */
function collect(buffer, sessionId, titles) {
  const next = NEEDLES.map((needle) => buffer.indexOf(needle))
  for (;;) {
    let hit = -1
    for (const at of next) if (at >= 0 && (hit < 0 || at < hit)) hit = at
    if (hit < 0) return
    const start = buffer.lastIndexOf(NEWLINE, hit) + 1
    let end = buffer.indexOf(NEWLINE, hit)
    if (end < 0) end = buffer.length
    if (end - start <= MAX_LINE_BYTES) apply(buffer.toString('utf8', start, end), sessionId, titles)
    for (let index = 0; index < next.length; index++) if (next[index] >= 0 && next[index] < end) next[index] = buffer.indexOf(NEEDLES[index], end)
  }
}

/** Scans the complete lines of [from, to); returns where the next scan resumes and the unterminated last row. */
async function scan(fd, from, to, sessionId, titles) {
  const chunk = Buffer.allocUnsafe(Math.min(CHUNK, to - from))
  let carry = EMPTY, skipping = false, position = from, complete = from
  while (position < to) {
    const { bytesRead } = await fd.read(chunk, 0, Math.min(chunk.length, to - position), position)
    if (!bytesRead) break
    position += bytesRead
    let data = chunk.subarray(0, bytesRead)
    if (skipping) {
      const newline = data.indexOf(NEWLINE)
      if (newline < 0) continue
      data = data.subarray(newline + 1); skipping = false
    } else if (carry.length) data = Buffer.concat([carry, data])
    const last = data.lastIndexOf(NEWLINE)
    if (last >= 0) collect(data.subarray(0, last + 1), sessionId, titles)
    const rest = data.subarray(last + 1)
    complete = position - rest.length
    // An oversized row is never metadata: drop it instead of buffering it until its newline arrives.
    if (rest.length > MAX_LINE_BYTES) { carry = EMPTY; skipping = true } else carry = Buffer.from(rest)
  }
  return { offset: complete, trailing: carry }
}

async function tail(fd, offset) {
  const length = Math.min(TAIL, offset)
  if (!length) return EMPTY
  const bytes = Buffer.alloc(length)
  const { bytesRead } = await fd.read(bytes, 0, length, offset - length)
  return bytes.subarray(0, bytesRead)
}

function remember(file, entry) {
  remembered.delete(file)
  remembered.set(file, entry)
  if (remembered.size > MAX_REMEMBERED) remembered.delete(remembered.keys().next().value)
}

/**
 * Titles may live in the middle of a long session; retain only typed title metadata.
 *
 * Every open Claude chat asks for its title every few seconds and a session history grows to tens of megabytes, so
 * the history is searched as raw bytes and, being append-only, only the bytes added since the previous read are
 * searched. The bytes just before the resume point prove the history was appended to rather than rewritten.
 */
export async function readClaudeTitle(file, sessionId) {
  try { await noLinks(file) } catch (error) { if (error.code === 'ENOENT') return ''; throw error }
  const fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await fd.stat()
    if (!info.isFile() || info.size > MAX_BYTES) throw new Error('Metadados de título CLI indisponíveis ou demasiado grandes.')
    const prior = remembered.get(file)
    const resumed = prior && prior.dev === info.dev && prior.ino === info.ino && prior.sessionId === sessionId
      && info.size >= prior.offset && prior.tail.equals(await tail(fd, prior.offset))
    const titles = resumed ? { ...prior.titles } : {}
    const from = resumed ? prior.offset : 0
    if (info.size > from) {
      const { offset, trailing } = await scan(fd, from, info.size, sessionId, titles)
      remember(file, { dev: info.dev, ino: info.ino, sessionId, offset, tail: await tail(fd, offset), titles: { ...titles } })
      // The unterminated last row is read again next time, so its title is answered but not remembered.
      if (trailing.length) collect(trailing, sessionId, titles)
    } else if (!resumed) remembered.delete(file)
    return titles.customTitle || titles.aiTitle || titles.summary || ''
  } finally { await fd.close() }
}
