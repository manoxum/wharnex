// Sessions launched before a status-line fix keep writing the allowance record their own way, so successive reads of
// one window can still step backwards. Usage inside a window only grows; a lower reading is believed (a plan change)
// once nothing higher has been read for this long.
const SETTLE_MS = 180_000
const SAME_WINDOW_SECONDS = 60
const steady = new Map()

/** Holds a window's highest reading against transient lower ones. `scope` names one account window. */
export function steadyClaudeLimit(scope, limit, now = Date.now()) {
  const known = steady.get(scope)
  if (!limit) {
    if (known && known.resetsAt * 1000 <= now) steady.delete(scope)
    return limit
  }
  const sameWindow = known && Math.abs(known.resetsAt - limit.resetsAt) <= SAME_WINDOW_SECONDS
  if (!sameWindow || limit.usedPercent >= known.usedPercent) {
    steady.set(scope, { usedPercent: limit.usedPercent, resetsAt: limit.resetsAt })
    return limit
  }
  known.lowSince ??= now
  if (now - known.lowSince < SETTLE_MS) return { ...limit, usedPercent: known.usedPercent, resetsAt: known.resetsAt }
  steady.set(scope, { usedPercent: limit.usedPercent, resetsAt: limit.resetsAt })
  return limit
}
