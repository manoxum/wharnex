import { setLocalePreference } from '../../../../lib/workspace/localization'
import { registerPortugueseAccountFixture } from '../testing/accountLocaleFixture'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CliAccountCard } from '../CliAccountCard'

it('keeps login and profile editing available before usage arrives', () => {
  const login = vi.fn(), edit = vi.fn()
  render(<CliAccountCard engine="codex" account={{ id: 'default', label: 'Personal' }} usageAvailable={false} inUse={false} canUse={false} onLogin={login} onEdit={edit} onUse={vi.fn()}/>)
  expect(screen.getAllByText('Indisponível')).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(login).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Editar conta' }))
  expect(edit).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: 'Usar' })).toBeNull()
})

registerPortugueseAccountFixture()

it('honors English for authored actions while preserving the account name', () => {
  setLocalePreference('en')
  render(<CliAccountCard engine="codex" account={{ id: 'default', label: 'Conta pessoal' }} usageAvailable={false} inUse={false} canUse={false} onLogin={vi.fn()} onEdit={vi.fn()} onUse={vi.fn()}/>)
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Edit account' })).toBeTruthy()
  expect(screen.getAllByText('Unavailable')).toHaveLength(3)
  expect(screen.getByText('Conta pessoal')).toBeTruthy()
})
