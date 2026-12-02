import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ScopedLimitBanner } from './ScopedLimitBanner'
const mock = vi.hoisted(() => ({ usage: undefined as unknown }))
vi.mock('../../../lib/engine/consumption', () => ({ useCliAccountUsage: () => mock.usage }))
it('shows exhaustion only for the linked account, and hides it when that account has live allowance', () => {
  const hold = { kind: 'limit' as const, engine: 'codex' as const, accountId: 'old', since: 1, message: 'exhausted' }
  const view = render(<ScopedLimitBanner engine="codex" accountId="new" hold={hold} auto={false}/>)
  expect(screen.queryByText('Limite de uso atingido')).toBeNull()
  view.rerender(<ScopedLimitBanner engine="codex" accountId="old" hold={hold} auto={false}/>)
  expect(screen.getByText('Limite de uso atingido')).toBeTruthy()
  mock.usage = { engine: 'codex', accountId: 'old', limitsSource: 'live', limitsObservedAt: Date.now(), limits: { primary: { usedPercent: 33 }, secondary: null } }
  view.rerender(<ScopedLimitBanner engine="codex" accountId="old" hold={hold} auto={false}/>)
  expect(screen.queryByText('Limite de uso atingido')).toBeNull()
})
