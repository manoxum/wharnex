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


it('keeps the unique selected row and the detail account synchronized for pointer and arrow keys', async () => {
  render(<CliAccountsDrawer activeEngine="codex"/>)
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' }))
  fireEvent.change(screen.getByPlaceholderText('Nome da conta'), { target: { value: 'long-account-name@example.test' } })
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
  const work = await screen.findByRole('button', { name: 'long-account-name@example.test: detalhes' })
  const first = screen.getByRole('button', { name: 'Predefinida: detalhes' })
  fireEvent.click(first)
  expect(document.querySelector('[data-account]')?.getAttribute('data-account')).toBe('default')
  expect(first.getAttribute('aria-current')).toBe('true')
  expect(work.hasAttribute('aria-current')).toBe(false)
  fireEvent.keyDown(first, { key: 'ArrowDown' })
  expect(work.getAttribute('aria-current')).toBe('true')
  expect(first.hasAttribute('aria-current')).toBe(false)
  expect(document.activeElement).toBe(work)
  expect(document.querySelector('[data-account]')?.getAttribute('data-account')).not.toBe('default')
  expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1)
})
