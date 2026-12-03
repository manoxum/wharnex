import { expect, it } from 'vitest'
import { fitStatus } from './fitStatus'

it('moves lower-priority controls first and restores them when room returns', () => {
  const widths = [120, 88, 56, 32, 40]
  expect([352, 344, 308, 251, 170, 140].map((available) => fitStatus(widths, available, 4, 32)))
    .toEqual([5, 4, 3, 2, 1, 0])
})

it('uses the whole row when all controls fit without the overflow trigger', () => {
  expect(fitStatus([120, 80], 204, 4, 32)).toBe(2)
  expect(fitStatus([120, 80], 203, 4, 32)).toBe(1)
})
