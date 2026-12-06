import { constants } from 'node:fs'
import { noLinks } from './session-transfer/paths.mjs'
import { open } from 'node:fs/promises'
import path from 'node:path'
import { steadyClaudeLimit } from './consumption/claude-limit-stability.mjs'

const WINDOWS = [['primary', 'five_hour', 300], ['secondary', 'seven_day', 10080]]
const current = (value, now) => Number.isFinite(value?.used_percentage) && value.used_percentage >= 0 && value.used_percentage <= 100
  && Number.isFinite(value.resets_at) && value.resets_at * 1000 > now

/** The window as reported by the session whose numbers moved last; the record's own summary when it lists no sessions. */
function reported(data, key, now) {
  const sessions = data.sessions && typeof data.sessions === 'object' ? Object.values(data.sessions) : []
  const holders = sessions.filter((entry) => Number.isFinite(entry?.changedAt) && current(entry.windows?.[key], now))
  if (holders.length) return holders.reduce((latest, entry) => entry.changedAt > latest.changedAt ? entry : latest).windows[key]
  return current(data.windows?.[key], now) ? data.windows[key] : null
}

export async function readClaudeLimits(home, now = Date.now()) {
  let handle
  try {
    await noLinks(path.join(home, 'wharnex-quota.json'))
    handle = await open(path.join(home, 'wharnex-quota.json'), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    if (!(await handle.stat()).isFile()) return
    const bytes = Buffer.alloc(4097)
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0)
    if (bytesRead > 4096) return
    const data = JSON.parse(bytes.subarray(0, bytesRead).toString())
    if (!Number.isFinite(data.observedAt) || data.observedAt > now) return
    const limits = {}
    for (const [slot, key, minutes] of WINDOWS) {
      const value = reported(data, key, now)
      limits[slot] = steadyClaudeLimit(`${home}:${key}`, value && { usedPercent: value.used_percentage, windowMinutes: minutes, resetsAt: value.resets_at }, now)
    }
    if (limits.primary || limits.secondary) return { ...limits, observedAt: data.observedAt }
  } catch { /* Missing metadata is an unknown quota. */ }
  finally { await handle?.close() }
}
