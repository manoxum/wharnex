import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useCodeProblems } from './useCodeProblems'

const runtime = vi.hoisted(() => ({ markers: [] as object[], changed: () => {}, disposed: vi.fn() }))
vi.mock('../../../../../lib/editor/runtime/monaco', () => ({ monaco: { editor: {
  getModelMarkers: () => runtime.markers,
  getModel: () => true,
  onDidChangeMarkers: (callback: () => void) => { runtime.changed = callback; return { dispose: runtime.disposed } },
  onWillDisposeModel: () => ({ dispose: runtime.disposed }),
} } }))

it('observes live code markers and isolates the current project with relative navigation paths', async () => {
  const marker = (path: string) => ({ resource: { scheme: 'file', path }, severity: 8, startLineNumber: 3, startColumn: 2, message: 'Type mismatch', source: 'TypeScript' })
  runtime.markers = [marker('/work/a/src/app.ts'), marker('/work/another/src/other.ts')]
  const view = renderHook(({ project }) => useCodeProblems(project), { initialProps: { project: '/work/a' } })
  await waitFor(() => expect(view.result.current).toHaveLength(1))
  expect(view.result.current[0]).toMatchObject({ path: 'src/app.ts', line: 3, column: 2, error: true })
  act(() => { runtime.markers = []; runtime.changed() })
  expect(view.result.current).toEqual([])
  runtime.markers = [marker('/work/another/src/other.ts')]
  view.rerender({ project: '/work/another' })
  await waitFor(() => expect(view.result.current[0]?.path).toBe('src/other.ts'))
  runtime.markers = [marker('/C:/work/atlas/src/win.ts')]
  view.rerender({ project: 'C:\\work\\atlas' })
  await waitFor(() => expect(view.result.current[0]?.path).toBe('src/win.ts'))
  view.unmount()
  expect(runtime.disposed).toHaveBeenCalledTimes(6)
})
