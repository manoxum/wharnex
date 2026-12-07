import { expect, it } from 'vitest'
import { limitHoldFromNotice } from './notice'
import { detectUsageLimit } from '../usageLimit'

const at = (hour: number, minute = 0) => new Date(2026, 11, 6, hour, minute).getTime()
const text = '5-hour limit reached ∙ resets 4:20pm'

it('raises a limit whose reset is still ahead and keeps its first reading', () => {
  expect(limitHoldFromNotice(detectUsageLimit(text, at(15))!, {}, at(15))).toEqual({ message: text, resetAt: at(16, 20) })
})

it('does not raise the hold again when the CLI redraws the notice after the allowance returned', () => {
  const notice = { message: text, resetAt: at(16, 20) }
  // Without the first reading, a bare "4:20pm" seen at 16:29 would be taken for tomorrow.
  expect(limitHoldFromNotice({ message: text, resetAt: at(16, 20) + 86_400_000 }, { cliLimitNotice: notice }, at(16, 29))).toBeUndefined()
})

it('raises it again while the limit still holds, and for the same wording on a later window', () => {
  const notice = { message: text, resetAt: at(16, 20) }
  expect(limitHoldFromNotice({ message: text, resetAt: at(16, 20) }, { cliLimitNotice: notice }, at(15, 30))).toEqual(notice)
  const next = at(16, 20) + 86_400_000
  expect(limitHoldFromNotice({ message: text, resetAt: next }, { cliLimitNotice: notice }, next - 3_600_000)).toEqual({ message: text, resetAt: next })
})

it('ignores a notice the active hold already shows and keeps notices without an instant', () => {
  expect(limitHoldFromNotice({ message: 'quota' }, { cliHold: { kind: 'limit', since: 1, message: 'quota' } })).toBeUndefined()
  expect(limitHoldFromNotice({ message: 'quota' }, { cliLimitNotice: { message: 'quota' } })).toEqual({ message: 'quota', resetAt: undefined })
})

it('ignores a notice the conversation merely quotes while the account still shows allowance', () => {
  const now = at(18)
  const usage = { engine: 'claude', accountId: 'default', limitsSource: 'recorded', limitsObservedAt: now - 30_000,
    limits: { primary: { usedPercent: 45, windowMinutes: 300, resetsAt: null }, secondary: null } } as never
  expect(limitHoldFromNotice({ message: 'Usage limit reached' }, { engine: 'claude' }, now, usage)).toBeUndefined()
  expect(limitHoldFromNotice({ message: 'Usage limit reached' }, { engine: 'claude' }, now)).toEqual({ message: 'Usage limit reached', resetAt: undefined })
})
