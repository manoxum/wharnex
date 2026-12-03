/** Keep a prefix of the priority list, reserving the trigger only if needed. */
export function fitStatus(widths: number[], available: number, gap: number, trigger: number) {
  const total = widths.reduce((sum, width) => sum + width, 0) + Math.max(0, widths.length - 1) * gap
  if (total <= available) return widths.length
  let used = trigger
  let count = 0
  for (const width of widths) {
    used += gap + width
    if (used > available) break
    count++
  }
  return count
}
