const key = (sessionId: string) => `wharnex.git.auto-fetch.${sessionId}`
// Timers of different windows drift; this slack keeps one window's turn from being skipped by a few ms of jitter.
const JITTER_MS = 5_000

/**
 * Background remote fetch takes the project's apply lock and makes every open view reload its Git overview, so it
 * runs at most once per interval for a project across all windows, and never from a hidden window. A manual fetch
 * never asks for a turn.
 */
export function claimGitAutoFetch(sessionId: string, intervalMs: number, now = Date.now(), storage?: Storage): boolean {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false
  try {
    const store = storage ?? window.localStorage
    const last = Number(store.getItem(key(sessionId)))
    if (last > 0 && last <= now && now - last < intervalMs - JITTER_MS) return false
    store.setItem(key(sessionId), String(now))
  } catch { /* Without storage each window keeps its own cadence. */ }
  return true
}
