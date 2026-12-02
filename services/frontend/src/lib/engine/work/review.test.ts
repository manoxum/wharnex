import { afterEach, expect, it, vi } from 'vitest'
import type { GitOverview } from '../../../types'
import { api } from '../../transport/http/api'
import { loadCliReview } from './review'
const before = '1'.repeat(40), after = '2'.repeat(40)
const overview: GitOverview = { project_path: '/project', repository: '', repositories: [], available: true, commit_mode: 'auto', detached: false, has_identity: true,
  branches: [], remotes: [], tags: [], commits: [], pending: [], working: { clean: false, stageable_count: 1, files: [{ path: 'current.ts', kind: 'change', status: 'modified' }] } }
afterEach(() => vi.restoreAllMocks())
it('compares exact baseline/current SHAs and retains pending and pre-existing worktree distinctions', async () => {
  vi.spyOn(api, 'gitOverview').mockResolvedValue(overview)
  vi.spyOn(api, 'gitHead').mockResolvedValue({ detached: false, commit_sha: after })
  const preview = vi.spyOn(api, 'gitPreview').mockResolvedValue({ operation: 'merge', repository: '', from_label: before, to_label: after, from_sha: before, to_sha: after, diff: 'exact git patch' })
  const result = await loadCliReview('session', { at: 1, repositories: [{ path: '', label: 'Project', head: before, dirty: ['pre-existing.ts'] }] })
  expect(preview).toHaveBeenCalledWith('session', { operation: 'merge', repository: '', base_ref: before, ref: after })
  expect(result[0].committed).toMatchObject({ diff: 'exact git patch', from: before, to: after, truncated: false })
  expect(result[0].files[0].path).toBe('current.ts')
  expect(result[0].beforeDirty).toEqual(['pre-existing.ts'])
})
