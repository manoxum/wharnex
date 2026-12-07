import type { CliUsage } from '../../../../lib/engine'
import { act, render, screen, fireEvent } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { LocaleRoot, setLocalePreference } from '../../../../lib/workspace/localization'
import { AccountBrowser } from './AccountBrowser'

it('switches the entire account browser between English and Portuguese while retaining the search', () => {
  setLocalePreference('en')
  const props = { accounts: [{ id: 'default', label: 'Predefinida' }, { id: 'custom', label: 'Guardar' }], usage: { default: { loggedIn: true } as CliUsage }, errors: {}, available: true, activeId: 'default', onSelect: vi.fn(), actions: null, preferences: null, viewControls: null, children: null }
  render(<LocaleRoot>{() => <AccountBrowser {...props}/>}</LocaleRoot>)
  expect(screen.getByText('Default')).toBeTruthy()
  expect(screen.getByText('Signed in')).toBeTruthy()
  expect(screen.getByText('Select an account')).toBeTruthy()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Guardar' } })
  act(() => setLocalePreference('pt'))
  expect(screen.getByRole('searchbox')).toHaveProperty('value', 'Guardar')
  expect(screen.getByText('Guardar')).toBeTruthy()
  expect(screen.getByText('Selecione uma conta')).toBeTruthy()
  expect(screen.queryByText('Select an account')).toBeNull()
})
