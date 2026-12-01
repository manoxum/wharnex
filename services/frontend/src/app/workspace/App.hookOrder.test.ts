import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(process.cwd(), 'src/app/workspace/App.tsx'), 'utf8')

describe('App hook order', () => {
  // Opening a project turns `session` from undefined into a value. A hook placed after the Bootstrap early return runs on
  // only some renders, which React reports as error #310 and which leaves the window black.
  it('declares every hook above the `!session` early return', () => {
    const earlyReturn = source.indexOf('  if (!session) return <Bootstrap')
    expect(earlyReturn).toBeGreaterThan(-1)
    const after = source.slice(earlyReturn).split('\n').filter((line) => /^ {2}(?:const [^=]+= )?use[A-Z]\w*\(/.test(line))
    expect(after).toEqual([])
  })
})
