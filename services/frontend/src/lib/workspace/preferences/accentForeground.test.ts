import { expect, it } from 'vitest'
import { accentForeground } from './accentForeground'

it.each([
  [[0, 0, 0], '#ffffff'], [[255, 255, 255], '#000000'],
  [[117, 117, 117], '#ffffff'], [[118, 118, 118], '#ffffff'],
  [[0, 90, 158], '#ffffff'], [[0, 122, 204], '#ffffff'], [[110, 131, 148], '#ffffff'], [[179, 145, 100], '#000000'],
  [[18, 34, 51], '#ffffff'], [[255, 204, 0], '#000000'],
] as const)('uses the shared white-on-medium accent decision for RGB %j', (background, expected) => {
  expect(accentForeground(background)).toBe(expected)
})
