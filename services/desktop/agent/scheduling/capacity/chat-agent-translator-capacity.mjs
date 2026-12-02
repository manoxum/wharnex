// Size the ephemeral utility pool from due and running translation/release work.
// Each browser is created only after claiming a job and retired when it settles.
// The backend's canonical translator-N ids stop at 64.
export const MAX_TRANSLATOR_SLOTS = 64

export function translatorCapacityTarget({ due = 0, active = 0 } = {}) {
  const queued = Math.max(0, Math.floor(Number(due) || 0))
  const running = Math.max(0, Math.floor(Number(active) || 0))
  return Math.min(MAX_TRANSLATOR_SLOTS, Math.max(1, queued + running))
}
