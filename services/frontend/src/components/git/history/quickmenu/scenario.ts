import { fireEvent, screen } from '@testing-library/react'
import { expect, vi } from 'vitest'
import type { GitOverview } from '../../../../types'

vi.mock('../../../../lib/transport/http/api', async () => {
  const actual = await vi.importActual<typeof import('../../../../lib/transport/http/api')>('../../../../lib/transport/http/api')
  return {
    ...actual,
    api: {
      ...actual.api,
      gitOverview: vi.fn(),
      gitHead: vi.fn(),
      gitFetch: vi.fn(),
      gitPull: vi.fn(),
      gitPush: vi.fn(),
      gitPreview: vi.fn(),
      commitGitWorktree: vi.fn(),
      gitSwitch: vi.fn(),
      getSession: vi.fn(),
    },
  }
})

export function overview(): GitOverview {
  return {
    project_path: '/w/alpha', project_version: 'v1.2.64.0', available: true, commit_mode: 'auto', detached: false, has_identity: true,
    repository: '', repositories: [],
    current_branch: 'main',
    branches: [
      { name: 'main', current: true, commit_sha: 'a1', subject: 'feat: current', upstream: 'origin/main', ahead: 1, behind: 0, has_upstream: true, gone: false, counterpart: 'origin/main', has_counterpart: true },
      { name: 'feature', current: false, commit_sha: 'b2', subject: 'feat: branch', ahead: 0, behind: 2, has_upstream: false, gone: false },
      { name: 'origin/main', remote: 'origin', current: false, commit_sha: 'a0', subject: 'feat: remote', ahead: 0, behind: 1, has_upstream: false, gone: false, counterpart: 'main', has_counterpart: true },
    ],
    remotes: [{ name: 'origin', url: 'https://github.com/org/repo.git' }],
    tags: [], commits: [], pending: [], working: { clean: true, stageable_count: 0, files: [] },
  }
}

export function overviewWith(patch: Partial<GitOverview>): GitOverview {
  return { ...overview(), ...patch }
}

export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

export async function openBadge() {
  fireEvent.click(await screen.findByRole('button', { name: 'Git: main, projeto v1.2.64.0' }))
  expect(await screen.findByRole('region', { name: 'Operações da branch atual' })).toBeTruthy()
}

