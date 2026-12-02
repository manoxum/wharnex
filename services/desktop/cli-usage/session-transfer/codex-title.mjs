import { metadataLines } from './metadata-lines.mjs'

/** The native name index is metadata only; keep the latest exact-session name. */
export async function readCodexTitles(file, ids) {
  const titles = new Map()
  for await (const line of metadataLines(file)) {
    try {
      const row = JSON.parse(line)
      if (ids.has(row?.id) && typeof row.thread_name === 'string') {
        titles.set(row.id, row.thread_name.replace(/\s+/g, ' ').trim().slice(0, 200))
      }
    } catch { /* Incomplete native metadata is retried on the next poll. */ }
  }
  return titles
}

export async function readCodexTitle(file, sessionId) {
  return (await readCodexTitles(file, new Set([sessionId]))).get(sessionId) || ''
}
