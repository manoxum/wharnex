// Three-way merge for the editor's optimistic-concurrency conflict: the file changed
// on disk (agent, git, formatter) while the user's draft was open. When both sides
// touched disjoint regions of the base text, both edits are kept; otherwise the
// caller must surface the conflict.
type Span = { start: number; endBase: number; endNew: number }

function changedSpan(base: string[], next: string[]): Span | null {
  let start = 0
  while (start < base.length && start < next.length && base[start] === next[start]) start++
  if (start === base.length && start === next.length) return null
  let endBase = base.length
  let endNew = next.length
  while (endBase > start && endNew > start && base[endBase - 1] === next[endNew - 1]) { endBase--; endNew-- }
  return { start, endBase, endNew }
}

export function mergeExternalChange(base: string, ours: string, theirs: string): string | null {
  if (ours === theirs) return theirs
  if (ours === base) return theirs
  if (theirs === base) return ours
  const b = base.split('\n')
  const o = ours.split('\n')
  const t = theirs.split('\n')
  const mine = changedSpan(b, o)
  const other = changedSpan(b, t)
  if (!mine || !other) return mine ? ours : theirs
  // Overlap (or touching insertions at the same point) cannot be merged safely.
  const disjoint = mine.endBase < other.start || other.endBase < mine.start
  if (!disjoint) return null
  const [first, second, firstLines, secondLines] = mine.start < other.start ? [mine, other, o, t] : [other, mine, t, o]
  return [
    ...b.slice(0, first.start),
    ...firstLines.slice(first.start, first.endNew),
    ...b.slice(first.endBase, second.start),
    ...secondLines.slice(second.start, second.endNew),
    ...b.slice(second.endBase),
  ].join('\n')
}
