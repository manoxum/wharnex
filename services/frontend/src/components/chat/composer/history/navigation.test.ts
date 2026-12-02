import { describe, expect, it } from 'vitest'
import { PromptNavigation, type HistoryKey } from './navigation'

const up: HistoryKey = { key: 'ArrowUp', repeat: false, modified: false, composing: false, firstLine: true, lastLine: true, now: 0 }
describe('prompt history keyboard boundary', () => {
  it('requires two distinct consecutive Up presses, then traverses and restores the draft', () => {
    const navigation = new PromptNavigation()
    expect(navigation.move(up, 3)).toBeUndefined()
    expect(navigation.move({ ...up, repeat: true, now: 20 }, 3)).toBeUndefined()
    expect(navigation.move({ ...up, now: 100 }, 3)).toBe(2)
    expect(navigation.move(up, 3)).toBe(1)
    expect(navigation.move(up, 3)).toBe(0)
    expect(navigation.move(up, 3)).toBe(0)
    for (const index of [1, 2, 3]) expect(navigation.move({ ...up, key: 'ArrowDown' }, 3)).toBe(index)
  })
  it.each([
    { key: 'a' }, { firstLine: false }, { modified: true }, { composing: true }, { now: 701 },
  ])('disarms on editing, multiline cursor, modifiers, composition or delay: %j', (change) => {
    const navigation = new PromptNavigation()
    navigation.move(up, 2)
    expect(navigation.move({ ...up, ...change }, 2)).toBeUndefined()
    if (!('now' in change)) expect(navigation.move({ ...up, now: 100 }, 2)).toBeUndefined()
  })
  it('leaves Down available for moving within multiline text', () => {
    const navigation = new PromptNavigation()
    navigation.move(up, 2); navigation.move(up, 2)
    expect(navigation.move({ ...up, key: 'ArrowDown', lastLine: false }, 2)).toBeUndefined()
    expect(navigation.index).toBe(1)
  })
})
