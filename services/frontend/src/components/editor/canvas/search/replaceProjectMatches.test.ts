import { expect, it } from 'vitest'
import { replaceFileMatches } from './replaceProjectMatches'

const file = { path: 'sample.txt', content: '😊 foo foo\r\n', sha256: 'saved-version', size: 15 }
const match = { path: file.path, sha256: file.sha256, line: 1, column: 4, end_column: 7, preview: '' }

it('uses UTF-16 ranges for multiple occurrences on the same line', () => {
  const second = { ...match, column: 8, end_column: 11 }
  expect(replaceFileMatches(file, [match, second], '$&')).toBe('😊 $& $&\r\n')
  expect(replaceFileMatches(file, [match], '')).toBe('😊  foo\r\n')
})

it('rejects coordinates belonging to an older file version', () => {
  expect(() => replaceFileMatches({ ...file, sha256: 'new-version' }, [match], 'x')).toThrow('mudou')
})

it('replaces multiline selections while retaining the BOM and other line endings', () => {
  const multiline = { ...file, content: '\uFEFFbefore one\r\ntwo after\r\n' }
  const range = { ...match, column: 8, end_line: 2, end_column: 4 }
  expect(replaceFileMatches(multiline, [range], 'three')).toBe('\uFEFFbefore three after\r\n')
})
