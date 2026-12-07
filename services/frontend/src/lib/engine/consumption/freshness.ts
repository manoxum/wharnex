import { formatMessage, interfaceLocale } from '../../workspace/localization'
import type { CliUsage } from '../usage'

export function usageFreshness(usage: CliUsage) {
  const at = usage.limitsObservedAt || usage.observedAt
  const time = at ? new Date(at).toLocaleTimeString(interfaceLocale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''
  if (usage.limitsSource === 'recorded') return formatMessage('Last local record{time}; a current reading is unavailable.', {
    time: time ? formatMessage(' at {time}', { time }) : '',
  })
  return time ? formatMessage('Updated at {time}', { time }) : ''
}
