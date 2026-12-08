import { expect, it } from 'vitest'
import type { GitOverview } from '../../../../../types'
import type { GitRepositoryOverviewEntry as Entry } from '../../../../../lib/git/workflow/gitProjectOverview'
import { worktreeState } from './worktreeState'

const root = (): Entry => ({
  repository: { path: '', label: 'root', depth: 0, root: true, initialized: true, available: true, detached: false },
  overview: { available: true, current_branch: 'main', detached: false, commits: [], branches: [{ name: 'main', current: true, has_upstream: true, upstream: 'origin/main', ahead: 2, behind: 3 }], working: { clean: true, files: [], stageable_count: 0 } } as unknown as GitOverview,
})

it('separates clean local files from unpublished and incoming commits', () => {
  expect(worktreeState([root()])).toMatchObject({ kind: 'clean', outgoing: 2, incoming: 3, branch: 'main', upstream: 'origin/main' })
})

it('refuses a clean state when any repository cannot be inspected', () => {
  expect(worktreeState([]).kind).toBe('unavailable')
  const missing = root()
  missing.repository = { ...missing.repository, path: 'module', root: false, available: false }
  missing.overview = undefined
  expect(worktreeState([root(), missing]).kind).toBe('unavailable')
  const failed = { ...missing, repository: { ...missing.repository, available: true }, error: 'Inspection failed' }
  expect(worktreeState([root(), failed]).kind).toBe('unavailable')
})

it('distinguishes active operations and incomplete empty inventories from clean worktrees', () => {
  const entry = root()
  entry.overview!.in_progress = 'rebase'
  expect(worktreeState([entry]).kind).toBe('operation')
  entry.overview!.in_progress = undefined
  entry.overview!.working.clean = false
  expect(worktreeState([entry]).kind).toBe('incomplete')
})

it('does not claim an upstream or incoming count for a local-only branch', () => {
  const entry = root()
  entry.overview!.branches[0].has_upstream = false
  expect(worktreeState([entry])).toMatchObject({ upstream: undefined, incoming: 0, outgoing: 0 })
})
