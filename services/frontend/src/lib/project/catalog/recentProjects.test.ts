import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const { requestMock, streams } = vi.hoisted(() => ({ requestMock: vi.fn(), streams: [] as Array<{ url: string; close: ReturnType<typeof vi.fn>; onmessage: ((event: { data: string }) => void) | null }> }))
vi.mock('../../transport/http/api', () => ({ request: requestMock }))
vi.mock('../../transport/http/liveEventStream', () => ({ openLiveEventStream: (url: string) => { const stream = { url, close: vi.fn(), onmessage: null }; streams.push(stream); return stream } }))
import { loadRecentWorkspaces, rememberRecent } from '../../chat/history/workspaceMemory'
import { forgetProject, useRecentProjects } from './recentProjects'

beforeEach(() => { localStorage.clear(); streams.length = 0; requestMock.mockReset().mockResolvedValue(undefined) })
afterEach(() => vi.restoreAllMocks())
const snapshot = (...paths: string[]) => act(() => streams.at(-1)!.onmessage?.({ data: JSON.stringify({ type: 'projects.snapshot', projects: paths.map((project_path) => ({ project_path })) }) }))

it('follows projects entering and leaving through one stream per window', () => {
  rememberRecent('/work/cached')
  const first = renderHook(() => useRecentProjects()), second = renderHook(() => useRecentProjects())
  expect(first.result.current[0]).toEqual(['/work/cached'])
  expect(streams.map((stream) => stream.url)).toEqual(['/api/projects/history/events'])
  snapshot('/work/new', '/work/cached')
  expect(first.result.current[0]).toEqual(['/work/new', '/work/cached'])
  snapshot('/work/new')
  expect(second.result.current[0]).toEqual(['/work/new'])
  expect(loadRecentWorkspaces()).toEqual(['/work/new'])
  first.unmount(); expect(streams[0].close).not.toHaveBeenCalled()
  second.unmount(); expect(streams[0].close).toHaveBeenCalled()
})

it('hands the local list to the backend only once', () => {
  rememberRecent('/work/local')
  renderHook(() => useRecentProjects()).unmount()
  expect(requestMock).toHaveBeenCalledTimes(1)
  renderHook(() => useRecentProjects()).unmount()
  expect(requestMock).toHaveBeenCalledTimes(1)
})

it('opens no stream inside an embedded project frame', () => {
  renderHook(() => useRecentProjects(false))
  expect(streams).toHaveLength(0)
})

it('forgets a project at once and puts it back when the backend refuses', async () => {
  rememberRecent('/work/b'); rememberRecent('/work/a b')
  const { result } = renderHook(() => useRecentProjects())
  await act(() => forgetProject('/work/a b'))
  expect(requestMock).toHaveBeenLastCalledWith('/api/projects/history?project_path=%2Fwork%2Fa%20b', { method: 'DELETE' })
  expect(result.current[0]).toEqual(['/work/b'])
  requestMock.mockRejectedValueOnce(new Error('offline'))
  await act(() => expect(forgetProject('/work/b')).rejects.toThrow('offline'))
  expect(result.current[0]).toEqual(['/work/b'])
})
