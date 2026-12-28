import { describe, expect, it } from 'vitest'
import { mergeExternalChange } from './mergeExternalChange'

describe('mergeExternalChange', () => {
  const base = 'a\nb\nc\nd\ne'
  it('keeps both edits in disjoint regions', () => {
    expect(mergeExternalChange(base, 'A\nb\nc\nd\ne', 'a\nb\nc\nd\nE')).toBe('A\nb\nc\nd\nE')
    expect(mergeExternalChange(base, 'a\nb\nc\nd\nE', 'A\nb\nc\nd\ne')).toBe('A\nb\nc\nd\nE')
  })
  it('adopts the disk version when the draft is unchanged', () => {
    expect(mergeExternalChange(base, base, 'x')).toBe('x')
  })
  it('returns null on overlapping edits', () => {
    expect(mergeExternalChange(base, 'a\nX\nc\nd\ne', 'a\nY\nc\nd\ne')).toBeNull()
  })
  it('accepts identical edits', () => {
    expect(mergeExternalChange(base, 'z', 'z')).toBe('z')
  })
})
