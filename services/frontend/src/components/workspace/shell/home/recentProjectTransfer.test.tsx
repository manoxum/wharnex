import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useRecentProjectActions } from './useRecentProjectActions'
import { openProjectFromHome } from './openProjectFromHome'
import { noticeDialog } from '../../../../lib/desktop/bridge/appDialog'
vi.mock('../../../../lib/desktop/bridge/appDialog', () => ({ noticeDialog: vi.fn(), confirmDialog: vi.fn() }))
afterEach(() => { vi.clearAllMocks(); delete window.wharnessDesktop })
it.each([false, true])('closes the recent-project chooser after a successful transfer, existing=%s', async existing => {
  const windows = { projects: vi.fn().mockResolvedValue({currentWindowId:'home',items:existing ? [{projectPath:'/work/app',windowId:'app'}] : []}), open:vi.fn().mockResolvedValue({ok:true}), focusProject:vi.fn().mockResolvedValue({ok:true}), close:vi.fn().mockResolvedValue({ok:true}) }
  const start = vi.fn(async (path: string) => { await openProjectFromHome(path, windows) })
  window.wharnessDesktop = { windows } as unknown as WharnessDesktopBridge
  const hook = renderHook(() => useRecentProjectActions(['/work/app'],start))
  await act(() => hook.result.current.open('/work/app'))
  expect(start).toHaveBeenCalledExactlyOnceWith('/work/app')
  expect(windows.close).toHaveBeenCalledOnce()
  expect(existing ? windows.focusProject : windows.open).toHaveBeenCalledOnce()
})
it('leaves the chooser open and reports a failed opening', async () => {
  const close = vi.fn()
  window.wharnessDesktop = { windows: {close} } as unknown as WharnessDesktopBridge
  const hook = renderHook(() => useRecentProjectActions([],vi.fn().mockRejectedValue(new Error('Opening failed'))))
  await act(() => hook.result.current.open('/work/app'))
  expect(close).not.toHaveBeenCalled()
  expect(noticeDialog).toHaveBeenCalledWith(expect.objectContaining({message:'Opening failed'}))
})
