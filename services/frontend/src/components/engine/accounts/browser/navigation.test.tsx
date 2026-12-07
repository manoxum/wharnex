import { afterEach, beforeEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CliAccountsDrawer } from '../CliAccountsDrawer'
import { registerPortugueseAccountFixture } from '../testing/accountLocaleFixture'

beforeEach(() => { localStorage.clear(); Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: undefined }) })
afterEach(cleanup)
registerPortugueseAccountFixture()

it('starts with a list, shows only the chosen account, and returns without expanding all profiles', async () => {
  render(<CliAccountsDrawer activeEngine="codex"/>)
  expect(await screen.findByRole('list', { name: 'Contas' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' }))
  fireEvent.change(screen.getByPlaceholderText('Nome da conta'), { target: { value: 'Work' } })
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
  expect(await screen.findByRole('button', { name: 'Todas as contas' })).toBeTruthy()
  expect(screen.getByRole('list', { name: 'Contas' })).toBeTruthy()
  expect(screen.getByRole('complementary', { name: 'Lista de contas' })).toBeTruthy()
  expect(screen.getByRole('region', { name: 'Detalhes da conta' })).toBeTruthy()
  expect(document.querySelectorAll('[data-account]')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Todas as contas' }))
  expect(document.querySelectorAll('[data-account]')).toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: 'Predefinida: detalhes' }))
  expect(document.querySelector('[data-account]')?.getAttribute('data-account')).toBe('default')
  fireEvent.click(screen.getByRole('tab', { name: /Claude Code/ }))
  expect(screen.getByRole('list', { name: 'Contas' })).toBeTruthy()
})
