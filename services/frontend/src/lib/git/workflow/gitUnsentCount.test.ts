import { expect, it } from 'vitest'
import type { GitOverview } from '../../../types'
import { gitUnsentCount } from './gitProjectOverview'

const overview = (patch: Partial<GitOverview>) => ({ working: { files: [] }, pending: [], commits: [], branches: [], ...patch }) as unknown as GitOverview

it('counts files to commit, pending commits and commits to push', () => {
  expect(gitUnsentCount(undefined)).toBe(0)
  expect(gitUnsentCount(overview({
    working: { files: [{ kind: 'modified' }, { kind: 'submodule' }, { kind: 'untracked' }] } as never,
    pending: [{}] as never,
    branches: [{ current: true, remote: false, has_upstream: true, gone: false, ahead: 2 }] as never,
  }))).toBe(5)
  expect(gitUnsentCount(overview({ commits: [{ pushed: false }, { pushed: true }] as never }))).toBe(1)
})
