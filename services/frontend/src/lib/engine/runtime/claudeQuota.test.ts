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
    expect(Object.keys(recorded)).toEqual(['observedAt', 'windows'])
    expect(recorded.windows).toEqual({ five_hour: { used_percentage: 15, resets_at: 9999999999 } })
  } finally { rmSync(directory, { recursive: true }) }
})
