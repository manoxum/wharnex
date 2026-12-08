import { interfaceLocale, translate as uiText } from '../../../../lib/workspace/localization'
import type { GitContributionDay } from '../../../../types'

export const CONTRIBUTION_CALENDAR_WEEKS = 53

export function buildContributionCalendar(days: GitContributionDay[]) {
  const byDate = new Map(days.map((day) => [utcDateKey(new Date(day.started_at)), day]))
  const parsedDates = days.map((day) => new Date(day.started_at)).filter((date) => !Number.isNaN(date.getTime()))
  const lastContribution = parsedDates.length ? new Date(Math.max(...parsedDates.map((date) => date.getTime()))) : new Date()
  const endWeekStart = mondayUTC(lastContribution)
  const start = addUTCDays(endWeekStart, -(CONTRIBUTION_CALENDAR_WEEKS - 1) * 7)
  const maxCommits = Math.max(1, ...days.map((day) => day.commits))
  const cells = Array.from({ length: CONTRIBUTION_CALENDAR_WEEKS * 7 }, (_, index) => {
    const date = addUTCDays(start, index)
    const key = utcDateKey(date)
    const day = byDate.get(key)
    const commits = day?.commits ?? 0
    return { key, commits, additions: day?.additions ?? 0, deletions: day?.deletions ?? 0, level: contributionLevel(commits, maxCommits) }
  })
  const months: Array<{ label: string; column: number }> = []
  let previousMonth = -1
  for (let week = 0; week < CONTRIBUTION_CALENDAR_WEEKS; week++) {
    const date = addUTCDays(start, week * 7)
    if (date.getUTCMonth() !== previousMonth) {
      months.push({ label: new Intl.DateTimeFormat(interfaceLocale(), { month: 'short', timeZone: 'UTC' }).format(date), column: week + 1 })
      previousMonth = date.getUTCMonth()
    }
  }
  const last = addUTCDays(start, CONTRIBUTION_CALENDAR_WEEKS * 7 - 1)
  return {
    cells,
    months,
    total: cells.reduce((sum, cell) => sum + cell.commits, 0),
    firstDate: formatContributionWeek(start.toISOString()),
    lastDate: formatContributionWeek(last.toISOString()),
  }
}

function contributionLevel(commits: number, max: number) {
  if (commits <= 0) return 0
  const ratio = commits / max
  if (ratio <= .25) return 1
  if (ratio <= .5) return 2
  if (ratio <= .75) return 3
  return 4
}

function mondayUTC(value: Date) {
  const date = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()))
  const weekday = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() - weekday + 1)
  return date
}

function addUTCDays(value: Date, days: number) {
  const date = new Date(value)
  date.setUTCDate(date.getUTCDate() + days)
  return date
}

function utcDateKey(value: Date) {
  if (Number.isNaN(value.getTime())) return ''
  return value.toISOString().slice(0, 10)
}

export function contributorInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts.at(-1)![0]}`.toUpperCase()
}

function formatContributionWeek(value: string) {
  return new Intl.DateTimeFormat(interfaceLocale(), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value))
}

export function shortContributionDate(value: string) {
  return new Intl.DateTimeFormat(interfaceLocale(), { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(value))
}

export function formatCommitDate(value: string) {
  if (!value) return uiText('data desconhecida')
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(interfaceLocale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}
