import { setLocalePreference } from '../../../../lib/workspace/localization'
import { describe, it, expect } from 'vitest'
import { formatTokens, formatReset } from '../../../../lib/engine'
import { registerPortugueseAccountFixture } from '../testing/accountLocaleFixture'
describe('usage formatting', () => {
  it('abbreviates token counts', () => { expect([formatTokens(950), formatTokens(4200), formatTokens(12_000), formatTokens(2_500_000)]).toEqual(['950', '4.2 k', '12 k', '2.5 M']) })
  it('describes when a limit window resets', () => {
    const now = Date.parse('2026-12-01T12:00:00Z')
    expect(formatReset((now + 30 * 60_000) / 1000, now)).toBe('repõe em 30 min')
    expect(formatReset((now + 5 * 3_600_000) / 1000, now)).toBe('repõe em 5 h')
    expect(formatReset((now + 4 * 86_400_000) / 1000, now)).toBe('repõe em 4 d')
    expect(formatReset(null, now)).toBe('')
  })
})


registerPortugueseAccountFixture()

it('uses the interface language for reset hints', () => {
  setLocalePreference('en')
  const now = Date.parse('2026-12-08T12:00:00Z')
  expect(formatReset((now + 41 * 3600000) / 1000, now)).toBe('Resets in 41 h')
  setLocalePreference('pt')
})
