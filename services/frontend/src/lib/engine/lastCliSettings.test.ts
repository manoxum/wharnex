import { describe, expect, it } from 'vitest'
import { loadLastCliSettings, saveLastCliSettings } from './lastCliSettings'

const memory = () => { const data = new Map<string, string>(); return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v) } } }

describe('last CLI settings', () => {
  it('defaults to the CLI defaults', () => expect(loadLastCliSettings('codex', memory())).toEqual({ model: '', effort: '' }))
  it('remembers model and effort per engine', () => {
    const s = memory()
    saveLastCliSettings('codex', { model: 'gpt-x', effort: 'high' }, s)
    saveLastCliSettings('claude', { model: 'opus', effort: 'max' }, s)
    expect(loadLastCliSettings('codex', s)).toEqual({ model: 'gpt-x', effort: 'high' })
    expect(loadLastCliSettings('claude', s)).toEqual({ model: 'opus', effort: 'max' })
  })
  it('merges partial updates', () => {
    const s = memory()
    saveLastCliSettings('claude', { model: 'opus', effort: 'high' }, s)
    saveLastCliSettings('claude', { effort: 'low' }, s)
    expect(loadLastCliSettings('claude', s)).toEqual({ model: 'opus', effort: 'low' })
  })
  it('ignores corrupt storage', () => { const s = memory(); s.setItem('wharnex.cli.last-settings.v1', '{bad'); expect(loadLastCliSettings('codex', s).model).toBe('') })
})
