import { describe, expect, it } from 'vitest'
import type { NativeSubagent } from '../../../lib/engine/subagents'
import { FINISHED_RETENTION_MS, splitSubagents } from './visibility'

const now = Date.parse('2026-12-19T18:00:00Z')
const agent = (id: string, state: NativeSubagent['state'], minutesAgo: number): NativeSubagent =>
  ({ id, parentId: 's', name: id, kind: '', depth: 1, state, updatedAt: new Date(now - minutesAgo * 60_000).toISOString(), truncated: false })

describe('splitSubagents', () => {
  it('os que trabalham e os de estado desconhecido ficam sempre, por antigos que sejam', () => {
    const { visible, hidden } = splitSubagents([agent('w', 'working', 600), agent('u', 'unknown', 600)], new Set(), now)
    expect(visible.map((a) => a.id)).toEqual(['w', 'u'])
    expect(hidden).toEqual([])
  })
  it('os terminados recentes ficam; os terminados há mais de 30 minutos saem', () => {
    const { visible, hidden } = splitSubagents([agent('new', 'completed', 5), agent('old', 'completed', FINISHED_RETENTION_MS / 60_000 + 1), agent('stop', 'stopped', 90), agent('bad', 'failed', 31)], new Set(), now)
    expect(visible.map((a) => a.id)).toEqual(['new'])
    expect(hidden.map((a) => a.id)).toEqual(['old', 'stop', 'bad'])
  })
  it('limpar esconde os terminados escolhidos, mas nunca um que ainda trabalha', () => {
    const { visible, hidden } = splitSubagents([agent('done', 'completed', 1), agent('work', 'working', 1)], new Set(['done', 'work']), now)
    expect(visible.map((a) => a.id)).toEqual(['work'])
    expect(hidden.map((a) => a.id)).toEqual(['done'])
  })
})
