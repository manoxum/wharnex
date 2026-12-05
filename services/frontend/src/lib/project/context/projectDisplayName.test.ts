import { expect, it } from 'vitest'
import { projectDisplayName } from './projectDisplayName'

it('names a project by its last path segment on any separator', () => {
  expect(projectDisplayName('/workspace/demo/')).toBe('demo')
  expect(projectDisplayName('C:\\work\\loja')).toBe('loja')
  expect(projectDisplayName('solo')).toBe('solo')
  expect(projectDisplayName('')).toBe('')
})
