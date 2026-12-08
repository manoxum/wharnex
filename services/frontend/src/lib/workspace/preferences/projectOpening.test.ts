import { beforeEach, expect, it } from 'vitest'
import { loadProjectOpeningPreference, saveProjectOpeningPreference } from './projectOpening'

beforeEach(() => localStorage.clear())

it('uses ask every time by default and restores it when reset', () => {
  expect(loadProjectOpeningPreference()).toBe('ask')
  saveProjectOpeningPreference('replace')
  expect(loadProjectOpeningPreference()).toBe('replace')
  saveProjectOpeningPreference('ask')
  expect(loadProjectOpeningPreference()).toBe('ask')
})

it('keeps the new-window choice independently', () => {
  saveProjectOpeningPreference('new-window')
  expect(loadProjectOpeningPreference()).toBe('new-window')
})

it.each([['new', 'new-window'], ['replace', 'replace']])('keeps the legacy %s choice until it is reset', (legacy, expected) => {
  localStorage.setItem('whx.project-open.remembered-choice.v1', legacy)
  expect(loadProjectOpeningPreference()).toBe(expected)
  saveProjectOpeningPreference('ask')
  expect(loadProjectOpeningPreference()).toBe('ask')
})
