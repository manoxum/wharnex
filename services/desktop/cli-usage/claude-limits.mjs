import { constants } from 'node:fs'
import { noLinks } from './session-transfer/paths.mjs'
import { open } from 'node:fs/promises'
import path from 'node:path'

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
    const window = (key, minutes) => {
      const value = data.windows?.[key]
      if (!Number.isFinite(value?.used_percentage) || value.used_percentage < 0 || value.used_percentage > 100 || !Number.isFinite(value.resets_at) || value.resets_at * 1000 <= now) return null
      return { usedPercent: value.used_percentage, windowMinutes: minutes, resetsAt: value.resets_at }
    }
    const limits = { primary: window('five_hour', 300), secondary: window('seven_day', 10080) }
    if (limits.primary || limits.secondary) return { ...limits, observedAt: data.observedAt }
  } catch { /* Missing metadata is an unknown quota. */ }
  finally { await handle?.close() }
}
