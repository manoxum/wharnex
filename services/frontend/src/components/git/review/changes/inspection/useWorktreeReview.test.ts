import { overview } from '../../testing/fixtures'
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { api } from '../../../../../lib/transport/http/api'
import type { GitRepositoryOverviewEntry } from '../../../../../lib/git/workflow/gitProjectOverview'
import { useWorktreeReview } from './useWorktreeReview'

const entry = (clean = false): GitRepositoryOverviewEntry => ({ repository: { path: '', label: 'root', root: true, initialized: true, available: true, detached: false, depth: 0 }, overview: overview(clean ? { working: { clean: true, stageable_count: 0, files: [] } } : {}) })
const file = (path: string) => ({ path, diff: `diff of ${path}` })

it('clears the selected diff when refreshed files become clean', async () => {
  vi.mocked(api.gitFileDiff).mockResolvedValue(file('app.go'))
  const hook = renderHook(({ entries }) => useWorktreeReview('session', entries, vi.fn()), { initialProps: { entries: [entry()] } })
  await act(async () => { await hook.result.current.open('', 'app.go') })
  expect(hook.result.current.state?.initialFile.path).toBe('app.go')
  hook.rerender({ entries: [entry(true)] })
  expect(hook.result.current.state).toBeNull()
})

it('ignores an older diff response and a response for a file removed during its request', async () => {
  let finish!: (value: ReturnType<typeof file>) => void
  vi.mocked(api.gitFileDiff).mockImplementationOnce(() => new Promise(resolve => { finish = resolve })).mockResolvedValue(file('new.ts'))
  const hook = renderHook(({ entries }) => useWorktreeReview('session', entries, vi.fn()), { initialProps: { entries: [entry()] } })
  let pending!: Promise<void>
  act(() => { pending = hook.result.current.open('', 'app.go') })
  await act(async () => { await hook.result.current.open('', 'new.ts') })
  await act(async () => { finish(file('app.go')); await pending })
  expect(hook.result.current.state?.initialFile.path).toBe('new.ts')
  vi.mocked(api.gitFileDiff).mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  act(() => { pending = hook.result.current.open('', 'app.go') })
  hook.rerender({ entries: [entry(true)] })
  await act(async () => { finish(file('app.go')); await pending })
  expect(hook.result.current.state).toBeNull()
})
