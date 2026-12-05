import { registerPortugueseAccountFixture } from '../testing/accountLocaleFixture'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AccountSessionDialog } from './AccountSessionDialog'
import { exportCliAccountSession, importCliAccountSession } from '../../../../lib/engine'
vi.mock('../../../../lib/engine', () => ({ exportCliAccountSession: vi.fn(), importCliAccountSession: vi.fn() }))
const password = 'synthetic file password'
const account = { id: 'default', label: 'Minha conta' }

it('exports only after password confirmation and clears the secret after success', async () => {
  vi.mocked(exportCliAccountSession).mockResolvedValue({ cancelled: false, filename: 'session.whxa' })
  render(<AccountSessionDialog engine="codex" account={account} onImported={vi.fn()} onClose={vi.fn()}/>)
  fireEvent.change(screen.getByLabelText('Palavra-passe do ficheiro'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Exportar ficheiro' }))
  expect(exportCliAccountSession).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Confirmar palavra-passe'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Exportar ficheiro' }))
  await waitFor(() => expect(screen.getByText(/Sessão exportada para session.whxa/)).toBeTruthy())
  expect(exportCliAccountSession).toHaveBeenCalledWith('codex', 'default', password)
  expect(screen.queryByLabelText('Palavra-passe do ficheiro')).toBeNull()
})

it('imports into the new native account returned by Desktop and applies the chosen label', async () => {
  vi.mocked(importCliAccountSession).mockResolvedValue({ cancelled: false, accountId: 'account-new' })
  const onImported = vi.fn(), onClose = vi.fn()
  render(<AccountSessionDialog engine="claude" onImported={onImported} onClose={onClose}/>)
  fireEvent.change(screen.getByLabelText('Nome da conta'), { target: { value: 'Partilhada' } })
  fireEvent.change(screen.getByLabelText('Palavra-passe do ficheiro'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Escolher ficheiro e importar' }))
  await waitFor(() => expect(onImported).toHaveBeenCalledWith('account-new', 'Partilhada'))
  expect(onClose).toHaveBeenCalledOnce()
})

it('keeps the import dialog open and existing accounts unchanged when decryption fails', async () => {
  vi.mocked(importCliAccountSession).mockRejectedValue(new Error('Palavra-passe incorreta'))
  const onImported = vi.fn(), onClose = vi.fn()
  render(<AccountSessionDialog engine="codex" onImported={onImported} onClose={onClose}/>)
  fireEvent.change(screen.getByLabelText('Palavra-passe do ficheiro'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Escolher ficheiro e importar' }))
  await waitFor(() => expect(screen.getByText('Palavra-passe incorreta')).toBeTruthy())
  expect(onImported).not.toHaveBeenCalled(); expect(onClose).not.toHaveBeenCalled()
})

registerPortugueseAccountFixture()
