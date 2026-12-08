import { registerPortugueseAccountFixture } from '../testing/accountLocaleFixture'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CliAccountsDrawer } from '../CliAccountsDrawer'
const ID = 'account-123e4567-e89b-12d3-a456-426614174000'
const password = 'synthetic file password'
afterEach(() => { cleanup(); localStorage.clear(); delete window.wharnessDesktop })
const read = async (engine: string, accountId: string) => ({ engine, accountId, loggedIn: true, days: [], today: 0, last7d: 0, last30d: 0, scannedFiles: 0, truncated: false })

it('exposes account export with a named secret-input request and no credential bytes in the renderer', async () => {
  const exportSession = vi.fn().mockResolvedValue({ cancelled: false, filename: 'session.whxa' })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { read, accounts: async () => [], exportSession } } })
  render(<CliAccountsDrawer activeEngine="codex"/>)
  fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Gerir sessão' })); fireEvent.click(screen.getByRole('button', { name: 'Exportar sessão' }))
  fireEvent.change(screen.getByLabelText('Palavra-passe do ficheiro'), { target: { value: password } })
  fireEvent.change(screen.getByLabelText('Confirmar palavra-passe'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Exportar ficheiro' }))
  await waitFor(() => expect(exportSession).toHaveBeenCalledWith({ engine: 'codex', accountId: 'default', password, humanConfirmed: true }))
  expect(await screen.findByText(/Sessão exportada para session.whxa/)).toBeTruthy()
})

it('adds an imported profile to the account list without switching the running chat', async () => {
  const importSession = vi.fn().mockResolvedValue({ cancelled: false, accountId: ID })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { read, accounts: async () => [], importSession } } })
  const onUseAccount = vi.fn()
  render(<CliAccountsDrawer activeEngine="claude" onUseAccount={onUseAccount}/>)
  fireEvent.click(screen.getByRole('button', { name: 'Importar sessão' }))
  fireEvent.change(screen.getByLabelText('Nome da conta'), { target: { value: 'Recebida' } })
  fireEvent.change(screen.getByLabelText('Palavra-passe do ficheiro'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Escolher ficheiro e importar' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Recebida: detalhes' })).toBeTruthy())
  expect(importSession).toHaveBeenCalledWith({ engine: 'claude', password, humanConfirmed: true })
  expect(onUseAccount).not.toHaveBeenCalled()
})

registerPortugueseAccountFixture()
