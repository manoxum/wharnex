/** A CLI stopped because the account's usage allowance ran out (adr/ADR-0100). */
export type UsageLimit = { message: string; /** Epoch ms when the allowance returns, when the CLI said so. */ resetAt?: number }

// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][A-Z0-9]|\x1b[=>]/g
export const stripAnsi = (text: string) => text.replace(ANSI, '').replace(/\r/g, '')

// What Claude Code ("5-hour limit reached ∙ resets 5pm", "You've hit your limit") and Codex ("You've hit your usage limit … try again at …") print.
const LIMIT = /(?:you['’]ve (?:hit|reached) your (?:\w+[- ])?(?:usage )?limit|(?:\d+-hour|weekly|session|opus|sonnet|usage)\s+limit (?:reached|hit|exceeded)|usage limit (?:reached|exceeded)|limit will reset|rate limit(?:ed)? .*(?:try again|resets?))/i
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function atTime(base: Date, hour: number, minute: number, meridiem?: string): Date {
  let h = hour
  if (meridiem) h = (hour % 12) + (meridiem.toLowerCase() === 'pm' ? 12 : 0)
  const date = new Date(base)
  date.setHours(h, minute, 0, 0)
  return date
}

/** Best-effort reading of "resets 5pm", "resets Fri, Dec 4 at 5:00 PM", "try again at 10:30 PM" and "try again in 2h 5m". */
export function parseResetTime(text: string, now: number): number | undefined {
  const relative = /(?:try again|resets?|available|retry)\s+in\s+(?:(\d+)\s*(?:h|hours?)\b)?\s*(?:(\d+)\s*(?:m|min|minutes?)\b)?/i.exec(text)
  if (relative && (relative[1] || relative[2])) return now + ((Number(relative[1] || 0) * 60) + Number(relative[2] || 0)) * 60_000
  const clock = /(?:resets?|try again|available again)\s*(?:at\s+)?(?:(?:[A-Za-z]{3,9},?\s+)?(?:([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(?:at\s+)?)?)(\d{1,2})(?::(\d{2}))?\s*([ap]m)?/i.exec(text)
  if (!clock) return undefined
  const [, month, day, hour, minute, meridiem] = clock
  if (!meridiem && !minute) return undefined
  const current = new Date(now)
  let target = atTime(current, Number(hour), Number(minute || 0), meridiem)
  const monthIndex = month ? MONTHS.indexOf(month.slice(0, 3).toLowerCase()) : -1
  if (monthIndex >= 0 && day) {
    target.setMonth(monthIndex, Number(day))
    if (target.getTime() < now - 86_400_000) target.setFullYear(target.getFullYear() + 1)
  } else if (target.getTime() <= now) {
    target = new Date(target.getTime() + 86_400_000)
  }
  return target.getTime()
}

/** Reads terminal output (ANSI or plain) and reports a usage-limit stop, with the reset instant when it is stated. */
export function detectUsageLimit(output: string, now = Date.now()): UsageLimit | undefined {
  const lines = stripAnsi(output).split('\n').map((line) => line.trim()).filter(Boolean)
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    if (!LIMIT.test(lines[index])) continue
    const context = lines.slice(index, index + 3).join(' ')
    return { message: lines[index].slice(0, 200), resetAt: parseResetTime(context, now) }
  }
  return undefined
}
