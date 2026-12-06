import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { claudeQuotaStatusLine } from './claudeQuota'

it('projects status metadata into numeric quota without persisting other input', () => {
  const directory = mkdtempSync(join(tmpdir(), 'wharnex-quota-'))
  try {
    execFileSync('/bin/sh', ['-c', claudeQuotaStatusLine().command], {
      env: { ...process.env, CLAUDE_CONFIG_DIR: directory },
      input: JSON.stringify({ secret: 'must-not-be-stored', rate_limits: { five_hour: { used_percentage: 15, resets_at: 9999999999 } } }),
    })
    const recorded = JSON.parse(readFileSync(join(directory, 'wharnex-quota.json'), 'utf8'))
    expect(Object.keys(recorded)).toEqual(['observedAt', 'windows', 'sessions'])
    expect(JSON.stringify(recorded)).not.toContain('must-not-be-stored')
    expect(recorded.windows).toEqual({ five_hour: { used_percentage: 15, resets_at: 9999999999 } })
  } finally { rmSync(directory, { recursive: true }) }
})

it('keeps a still-valid window the next status update does not report', () => {
  const directory = mkdtempSync(join(tmpdir(), 'wharnex-quota-'))
  const run = (rate_limits: object) => execFileSync('/bin/sh', ['-c', claudeQuotaStatusLine().command], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: directory }, input: JSON.stringify({ rate_limits }),
  })
  try {
    run({ five_hour: { used_percentage: 1, resets_at: 9999999999 }, seven_day: { used_percentage: 2, resets_at: 9999999999 } })
    run({ five_hour: { used_percentage: 3, resets_at: 9999999999 } })
    const recorded = JSON.parse(readFileSync(join(directory, 'wharnex-quota.json'), 'utf8'))
    expect(recorded.windows).toEqual({ five_hour: { used_percentage: 3, resets_at: 9999999999 }, seven_day: { used_percentage: 2, resets_at: 9999999999 } })
  } finally { rmSync(directory, { recursive: true }) }
})

it('lets the session whose numbers changed most recently win over an idle one re-emitting stale values', () => {
  const directory = mkdtempSync(join(tmpdir(), 'wharnex-quota-'))
  const run = (session_id: string, five: number, week: number) => execFileSync('/bin/sh', ['-c', claudeQuotaStatusLine().command], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: directory },
    input: JSON.stringify({ session_id, rate_limits: { five_hour: { used_percentage: five, resets_at: 9999999999 }, seven_day: { used_percentage: week, resets_at: 9999999999 } } }),
  })
  const read = () => JSON.parse(readFileSync(join(directory, 'wharnex-quota.json'), 'utf8')).windows
  try {
    run('old', 0, 100)
    run('new', 3, 1)
    expect(read().seven_day.used_percentage).toBe(1)
    run('old', 0, 100) // idle session re-emitting the same cached numbers must not take over
    expect(read().seven_day.used_percentage).toBe(1)
    run('new', 4, 1)
    expect(read().five_hour.used_percentage).toBe(4)
  } finally { rmSync(directory, { recursive: true }) }
})

it('keeps every window steady while more idle sessions than the old eight-entry record re-emit stale numbers', () => {
  const directory = mkdtempSync(join(tmpdir(), 'wharnex-quota-'))
  const soon = Math.floor(Date.now() / 1000) + 3600
  const run = (session_id: string, rate_limits: object) => execFileSync('/bin/sh', ['-c', claudeQuotaStatusLine().command], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: directory }, input: JSON.stringify({ session_id, rate_limits }),
  })
  const idle = (index: number) => run(`idle-${index}`, { seven_day: { used_percentage: 50 + index, resets_at: 9999999999 } })
  try {
    for (let index = 0; index < 12; index += 1) idle(index)
    run('active', { five_hour: { used_percentage: 11, resets_at: soon }, seven_day: { used_percentage: 74, resets_at: 9999999999 } })
    for (let round = 0; round < 2; round += 1) for (let index = 0; index < 12; index += 1) {
      idle(index)
      const raw = readFileSync(join(directory, 'wharnex-quota.json'), 'utf8')
      expect(raw.length).toBeLessThanOrEqual(4096)
      expect(JSON.parse(raw).windows).toEqual({ five_hour: { used_percentage: 11, resets_at: soon }, seven_day: { used_percentage: 74, resets_at: 9999999999 } })
    }
  } finally { rmSync(directory, { recursive: true }) }
})

it('does not treat a lapsed window as news from an idle session', () => {
  const directory = mkdtempSync(join(tmpdir(), 'wharnex-quota-'))
  const run = (session_id: string, rate_limits: object) => execFileSync('/bin/sh', ['-c', claudeQuotaStatusLine().command], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: directory }, input: JSON.stringify({ session_id, rate_limits }),
  })
  const lapsing = Math.floor(Date.now() / 1000) + 2
  try {
    run('idle', { five_hour: { used_percentage: 100, resets_at: lapsing }, seven_day: { used_percentage: 60, resets_at: 9999999999 } })
    run('active', { seven_day: { used_percentage: 74, resets_at: 9999999999 } })
    execFileSync('sleep', ['2.2'])
    run('idle', { seven_day: { used_percentage: 60, resets_at: 9999999999 } })
    expect(JSON.parse(readFileSync(join(directory, 'wharnex-quota.json'), 'utf8')).windows).toEqual({ seven_day: { used_percentage: 74, resets_at: 9999999999 } })
  } finally { rmSync(directory, { recursive: true }) }
})
