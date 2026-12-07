import { expect, it } from 'vitest'
import { accountDisplayName } from './displayName'
import { setLocalePreference } from '../../workspace/localization'

it('localizes generated profile names and preserves custom labels', () => {
  setLocalePreference('en')
  expect(accountDisplayName({ id: 'default', label: 'Predefinida' })).toBe('Default')
  expect(accountDisplayName({ id: 'default', label: 'Guardar' })).toBe('Guardar')
  setLocalePreference('pt')
  expect(accountDisplayName({ id: 'default', label: 'Predefinida' })).toBe('Predefinida')
})
