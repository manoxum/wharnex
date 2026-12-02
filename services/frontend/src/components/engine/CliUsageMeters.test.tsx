import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const usage = vi.hoisted(() => ({ read: vi.fn(), available: vi.fn(() => true) }))
vi.mock('../../lib/engine/usage', async (original) => ({ ...(await original<object>()), cliUsageAvailable: usage.available, readCliUsage: usage.read }))
vi.mock('../../lib/transport/http/api', () => ({ api: { cliUsage: vi.fn(() => Promise.resolve({ usage: null })) } }))

import { CliUsageMeters } from './CliUsageMeters'

const base = { accountId: 'default', loggedIn: true, days: [], today: 12_000, last7d: 0, last30d: 0, scannedFiles: 1, truncated: false }

describe('CLI usage meters', () => {
  afterEach(() => { usage.read.mockReset(); usage.available.mockReturnValue(true) })

  it('shows the Codex 5-hour and weekly windows of the account in use', async () => {
    usage.read.mockResolvedValue({ ...base, engine: 'codex', limits: { primary: { usedPercent: 25, windowMinutes: 300, resetsAt: null }, secondary: { usedPercent: 95, windowMinutes: 10080, resetsAt: null } } })
    render(<CliUsageMeters sessionId="s" engine="codex" account="work"/>)
    await waitFor(() => expect(screen.getByLabelText('Consumo da conta')).toBeTruthy())
    expect(usage.read).toHaveBeenCalledWith('codex', 'work')
  })

  it('shows spent tokens for Claude and keeps the context meter before the first reply', async () => {
    usage.read.mockResolvedValue({ ...base, engine: 'claude', last5h: 3_000 })
    render(<CliUsageMeters sessionId="s" engine="claude"/>)
    await waitFor(() => expect(screen.getByLabelText('Consumo da conta').textContent).toContain('3k'))
    expect(screen.getByRole('meter', { name: 'Uso do contexto' }).getAttribute('aria-valuenow')).toBe('0')
  })

  it('omits the account chip outside the Desktop', () => {
    usage.available.mockReturnValue(false)
    render(<CliUsageMeters sessionId="s" engine="claude"/>)
    expect(screen.queryByLabelText('Consumo da conta')).toBeNull()
    expect(usage.read).not.toHaveBeenCalled()
  })
})
