import { describe, expect, it } from 'vitest'
import { cliDirectiveText } from './cliDirectives'

const context = { projectPath: '/work/app', projects: [{ name: 'core', projectPath: '/work/core' }] }

describe('cliDirectiveText', () => {
  it('turns @file into a native mention, keeping its position', () => {
    expect(cliDirectiveText('make @{[file]src/a.ts} match @{[ref]core/b.go}', context)).toBe('make @src/a.ts match @/work/core/b.go')
  })
  it('accepts typed spellings and aliases', () => {
    expect(cliDirectiveText('see @file:a.ts and @attach:/tmp/x', context)).toBe('see @a.ts and @/tmp/x')
  })
  it('quotes paths with spaces and describes unknown projects', () => {
    expect(cliDirectiveText('@file:<<my dir/a.ts>> @{[ref]other/x.ts}', context)).toBe('"my dir/a.ts" o projeto "other", ficheiro x.ts')
  })
  it('turns @see into prose and leaves plain text alone', () => {
    expect(cliDirectiveText('hello', context)).toBe('hello')
    expect(cliDirectiveText('@{[see]a.ts}', context)).toBe('(dar atenção especial a a.ts)')
  })
  it('states attach rules', () => {
    expect(cliDirectiveText('@{[attach]/data|-*.log}', context)).toBe('@/data (ignorar *.log)')
  })
  it('inlines the text of a referenced TODO', () => {
    expect(cliDirectiveText('fix @{[todo]t1} now', { ...context, todos: [{ id: 't1', body: 'rename x ' }] })).toBe('fix [TODO t1: rename x] now')
    expect(cliDirectiveText('@{[todo]gone}', context)).toBe('[TODO gone]')
  })
})
