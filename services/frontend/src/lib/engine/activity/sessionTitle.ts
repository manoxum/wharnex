/** Native status + session-id title only. Never accept thread names or prose. */
export function codexSessionTitle(payload: string) {
  const match = /^([02];(?:Working|Thinking|Waiting|Ready|Starting)) \| ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{5})([0-9a-f]{7}|\.\.\.)$/i.exec(payload)
  if (!match) return
  return { status: match[1], hint: match[2] + (match[3] === '...' ? '' : match[3]) }
}
