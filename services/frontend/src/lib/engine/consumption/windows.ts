import { translate as uiText, formatMessage } from '../../workspace/localization'
import type { CliUsageLimit } from '../usage'

export function quotaWindowLabel(limit: CliUsageLimit | null | undefined, fallback: 'primary' | 'secondary') {
  const minutes = limit?.windowMinutes
  if (minutes === 10080) return { label: uiText('Weekly'), short: uiText('week') }
  if (minutes === 300) return { label: uiText('5 hours'), short: '5h' }
  if (minutes && minutes > 0) {
    if (minutes % 1440 === 0) return { label: formatMessage('{count} days', { count: minutes / 1440 }), short: `${minutes / 1440}d` }
    if (minutes % 60 === 0) return { label: formatMessage('{count} hours', { count: minutes / 60 }), short: `${minutes / 60}h` }
    return { label: formatMessage('{count} minutes', { count: minutes }), short: `${minutes}m` }
  }
  return fallback === 'primary' ? { label: uiText('5 hours'), short: '5h' } : { label: uiText('Weekly'), short: uiText('week') }
}

export const weeklyQuota = (limits?: { primary: CliUsageLimit | null; secondary: CliUsageLimit | null }) =>
  [limits?.primary, limits?.secondary].find((limit) => limit?.windowMinutes === 10080) ||
  (!limits?.secondary?.windowMinutes ? limits?.secondary : undefined)
