import type { CliUsageLimit } from '../usage'

export function quotaWindowLabel(limit: CliUsageLimit | null | undefined, fallback: 'primary' | 'secondary') {
  const minutes = limit?.windowMinutes
  if (minutes === 10080) return { label: 'Semanal', short: 'sem' }
  if (minutes === 300) return { label: '5 horas', short: '5h' }
  if (minutes && minutes > 0) {
    if (minutes % 1440 === 0) return { label: `${minutes / 1440} dias`, short: `${minutes / 1440}d` }
    if (minutes % 60 === 0) return { label: `${minutes / 60} horas`, short: `${minutes / 60}h` }
    return { label: `${minutes} minutos`, short: `${minutes}m` }
  }
  return fallback === 'primary' ? { label: '5 horas', short: '5h' } : { label: 'Semanal', short: 'sem' }
}

export const weeklyQuota = (limits?: { primary: CliUsageLimit | null; secondary: CliUsageLimit | null }) =>
  [limits?.primary, limits?.secondary].find((limit) => limit?.windowMinutes === 10080) ||
  (!limits?.secondary?.windowMinutes ? limits?.secondary : undefined)
