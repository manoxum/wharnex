import { registerPortugueseAccountFixture } from './testing/accountLocaleFixture'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { DefaultAccountSelect } from './DefaultAccountSelect'
import { loadCliDefaultAccount, saveCliAccountName } from '../../../lib/engine/profiles'
const ID = 'account-123e4567-e89b-12d3-a456-426614174000'
afterEach(() => localStorage.clear())
it('selects the preferred account for new chats without invoking account-switch actions', async () => {
  await saveCliAccountName('codex', 'Trabalho', ID)
  render(<DefaultAccountSelect engine="codex"/>)
  fireEvent.change(screen.getByRole('combobox', { name: 'Conta predefinida' }), { target: { value: ID } })
  await waitFor(() => expect(loadCliDefaultAccount('codex')).toBe(ID))
  expect(screen.getByRole('combobox')).toHaveProperty('value', ID)
})

registerPortugueseAccountFixture()
