import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CliAccountCard } from './CliAccountCard'
import type { CliUsage } from '../../../lib/engine'

it('shows Claude five-hour and weekly used/remaining indicators from dated native data', () => {
  const usage = { engine: 'claude', accountId: 'default', loggedIn: true, days: [], today: 0, last7d: 0, last30d: 0,
    scannedFiles: 0, truncated: false, limitsSource: 'recorded', limitsObservedAt: Date.now() - 3600000,
    limits: { primary: { usedPercent: 82, windowMinutes: 300, resetsAt: null },
      secondary: { usedPercent: 44, windowMinutes: 10080, resetsAt: null } },
  } as CliUsage
  const props = { engine: 'claude' as const, account: { id: 'default', label: 'Claude' }, usage, inUse: true,
    canUse: true, onUse: vi.fn(), onLogin: vi.fn() }
  const view = render(<CliAccountCard {...props} view="used"/>)
  fireEvent.click(screen.getByRole('button', { name: 'Claude: detalhes' }))
  expect(screen.getByRole('meter', { name: '5 horas' }).getAttribute('aria-valuenow')).toBe('82')
  expect(screen.getByRole('meter', { name: 'Semanal' }).getAttribute('aria-valuenow')).toBe('44')
  expect(screen.getByText(/Último registo local/)).toBeTruthy()
  view.rerender(<CliAccountCard {...props} view="remaining"/>)
  expect(screen.getByRole('meter', { name: '5 horas' }).getAttribute('aria-valuenow')).toBe('18')
  expect(screen.getByRole('meter', { name: 'Semanal' }).getAttribute('aria-valuenow')).toBe('56')
})
