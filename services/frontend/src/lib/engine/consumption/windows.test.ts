import { expect, it } from 'vitest'
import { quotaWindowLabel, weeklyQuota } from './windows'
it('keeps a lone weekly primary window weekly instead of displaying it as five hours', () => {
  const primary = { usedPercent: 32, resetsAt: null, windowMinutes: 10080 }
  expect(quotaWindowLabel(primary, 'primary')).toEqual({ label: 'Semanal', short: 'sem' })
  expect(weeklyQuota({ primary, secondary: null })).toBe(primary)
})
it('uses reported duration while preserving legacy labels for windows without duration metadata', () => {
  expect(quotaWindowLabel({ usedPercent: 5, resetsAt: null, windowMinutes: 60 }, 'secondary').short).toBe('1h')
  expect(quotaWindowLabel(null, 'primary').label).toBe('5 horas')
  expect(quotaWindowLabel(null, 'secondary').label).toBe('Semanal')
})
