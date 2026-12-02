import { open } from 'node:fs/promises'
import { constants } from 'node:fs'
import { noLinks, MAX_BYTES } from './paths.mjs'
const types = new Set(['custom-title', 'ai-title', 'summary'])
const clean = (value) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 200) : ''
/** Titles may live in the middle of a long session; retain only typed title metadata. */
export async function readClaudeTitle(file, sessionId) {
  try { await noLinks(file) } catch (error) { if (error.code === 'ENOENT') return ''; throw error }
  const fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await fd.stat()
    if (!info.isFile() || info.size > MAX_BYTES) throw new Error('Metadados de título Claude indisponíveis ou demasiado grandes.')
    const titles = {}
    let pending = '', oversized = false
    const consume = (line) => {
      if (!/"type"\s*:\s*"(?:custom-title|ai-title|summary)"/.test(line)) return
      try {
        const row = JSON.parse(line)
        if (!types.has(row.type) || (row.sessionId && row.sessionId !== sessionId)) return
        for (const field of ['customTitle', 'aiTitle', 'summary']) if (typeof row[field] === 'string') titles[field] = clean(row[field])
      } catch { /* An incomplete native metadata record is retried next poll. */ }
    }
    if (!info.size) return ''
    const decoder = new TextDecoder()
    for await (const chunk of fd.createReadStream({ autoClose: false, highWaterMark: 65536, start: 0, end: info.size - 1 })) {
      const lines = decoder.decode(chunk, { stream: true }).split('\n')
      for (let index = 0; index < lines.length; index++) {
        if (!oversized) { pending += lines[index]; if (pending.length > 65536) { pending = ''; oversized = true } }
        if (index < lines.length - 1) { if (!oversized) consume(pending); pending = ''; oversized = false }
      }
    }
    if (!oversized) consume(pending + decoder.decode())
    return titles.customTitle || titles.aiTitle || titles.summary || ''
  } finally { await fd.close() }
}
