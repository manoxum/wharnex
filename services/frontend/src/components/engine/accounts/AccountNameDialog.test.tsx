import { registerPortugueseAccountFixture } from './testing/accountLocaleFixture'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CliAccountsDrawer } from './CliAccountsDrawer'
import { loadCliAccounts, renameCliAccount } from '../../../lib/engine'
vi.mock('../../terminal/workspace/InteractiveTerminal', () => ({ InteractiveTerminal: () => null }))

afterEach(() => localStorage.clear())

it('creates and edits a profile through the popup while preserving its identity', async () => {
  render(<CliAccountsDrawer activeEngine="codex" panelOptions={<button>Opções integradas</button>}/>)
  expect(screen.queryByPlaceholderText('Nome da conta')).toBeNull()
  const heading = screen.getByRole('heading', { name: 'Contas e consumo' }).closest('header')!
  expect(heading.contains(screen.getByRole('button', { name: 'Opções integradas' }))).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' }))
  fireEvent.change(screen.getByPlaceholderText('Nome da conta'), { target: { value: 'Trabalho' } })
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  const id = loadCliAccounts('codex')[1].id
  fireEvent.click(screen.getByRole('button', { name: 'Trabalho: detalhes' }))
  fireEvent.click(within(screen.getByRole('button', { name: 'Trabalho: detalhes' }).closest('li')!).getByRole('button', { name: 'Editar conta' }))
  fireEvent.change(screen.getByPlaceholderText('Nome da conta'), { target: { value: 'Pessoal' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(loadCliAccounts('codex')[1]).toEqual({ id, label: 'Pessoal' }))
  expect(screen.getByRole('button', { name: 'Pessoal: detalhes' })).toBeTruthy()
})

it('renames the default profile and rejects invalid names without altering stored identity', () => {
  expect(renameCliAccount('claude', 'default', 'Principal')[0]).toEqual({ id: 'default', label: 'Principal' })
  expect(loadCliAccounts('codex')[0].label).toBe('Predefinida')
  expect(() => renameCliAccount('claude', 'default', '  ')).toThrow()
  expect(loadCliAccounts('claude')[0].label).toBe('Principal')
})

registerPortugueseAccountFixture()
