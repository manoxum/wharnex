import { registerPortugueseAccountFixture } from './testing/accountLocaleFixture'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DefaultAccountSelect } from './DefaultAccountSelect'
import { accountPriorities, loadCliDefaultAccount, saveCliAccountName } from '../../../lib/engine/profiles'
const ID = 'account-123e4567-e89b-12d3-a456-426614174000'
afterEach(() => { localStorage.clear(); vi.unstubAllGlobals() })
it('selects the preferred account for new chats without invoking account-switch actions', async () => {
  await saveCliAccountName('codex', 'Trabalho', ID)
  render(<DefaultAccountSelect engine="codex"/>)
  fireEvent.change(screen.getByRole('combobox', { name: 'Conta predefinida' }), { target: { value: ID } })
  await waitFor(() => expect(loadCliDefaultAccount('codex')).toBe(ID))
  expect(screen.getByRole('combobox')).toHaveProperty('value', ID)
})

it('reorders and persists the quota selection priorities when Desktop usage is available', async () => {
  await saveCliAccountName('codex', 'Trabalho', ID)
  vi.stubGlobal('wharnessDesktop', { cliUsage: {} })
  render(<DefaultAccountSelect engine="codex"/>)
  fireEvent.click(screen.getByRole('button', { name: 'Subir prioridade de Trabalho' }))
  expect(accountPriorities('codex')).toEqual([ID, 'default'])
  const [first, second] = screen.getAllByRole('listitem')
  expect(within(first).getByText('1. Trabalho')).toBeTruthy()
  expect(within(second).getByText('2. Predefinida')).toBeTruthy()
})

registerPortugueseAccountFixture()
