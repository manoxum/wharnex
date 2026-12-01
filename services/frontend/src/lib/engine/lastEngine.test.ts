import { describe, expect, it } from 'vitest'
import { loadLastEngine, saveLastEngine } from './lastEngine'

const memory = () => { const data = new Map<string, string>(); return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v) } } }

describe('last engine', () => {
  it('defaults to whx', () => expect(loadLastEngine(memory())).toBe('whx'))
  it('remembers the saved engine', () => { const s = memory(); saveLastEngine('claude', s); expect(loadLastEngine(s)).toBe('claude') })
  it('ignores unknown values', () => { const s = memory(); s.setItem('wharnex.engine.last.v1', 'bogus'); expect(loadLastEngine(s)).toBe('whx') })
})
