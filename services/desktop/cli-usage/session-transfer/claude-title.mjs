import { metadataLines } from './metadata-lines.mjs'
const types = new Set(['custom-title', 'ai-title', 'summary'])
const clean = (value) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 200) : ''
/** Titles may live in the middle of a long session; retain only typed title metadata. */
export async function readClaudeTitle(file, sessionId) {
  const titles = {}
  for await (const line of metadataLines(file)) {
    if (!/"type"\s*:\s*"(?:custom-title|ai-title|summary)"/.test(line)) continue
    try {
      const row = JSON.parse(line)
      if (!types.has(row.type) || (row.sessionId && row.sessionId !== sessionId)) continue
      for (const field of ['customTitle', 'aiTitle', 'summary']) if (typeof row[field] === 'string') titles[field] = clean(row[field])
    } catch { /* An incomplete native metadata record is retried next poll. */ }
  }
  return titles.customTitle || titles.aiTitle || titles.summary || ''
}
