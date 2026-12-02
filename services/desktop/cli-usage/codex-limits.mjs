import { requestCodexAppServer } from './codex-app-server.mjs'

const positive = (value) => Number.isFinite(value) && value > 0 ? value : null

function limit(window) {
  if (window === null) return null
  if (!Number.isFinite(window?.usedPercent) || window.usedPercent < 0 || window.usedPercent > 100) return undefined
  return {
    usedPercent: window.usedPercent,
    windowMinutes: positive(window.windowDurationMins),
    resetsAt: positive(window.resetsAt),
  }
}

/** The CLI owns authentication; only the account's current numeric limit windows leave this boundary. */
export async function readCodexLimits(home, options = {}) {
  const response = await requestCodexAppServer(home, 'account/rateLimits/read', {}, options)
  const snapshot = response?.rateLimitsByLimitId?.codex ?? response?.rateLimits
  if (!snapshot) return undefined
  const primary = limit(snapshot.primary)
  const secondary = limit(snapshot.secondary)
  if (primary === undefined || secondary === undefined) return undefined
  return { primary, secondary }
}
