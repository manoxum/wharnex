import { expect, it, vi } from 'vitest'
import { openProjectFromHome } from './openProjectFromHome'
function windows() { return { projects:vi.fn().mockResolvedValue({currentWindowId:'home',items:[]}), focusProject:vi.fn().mockResolvedValue({ok:true}), open:vi.fn().mockResolvedValue({ok:true}), close:vi.fn().mockResolvedValue({ok:true}) } }
it('opens the project window before closing its chooser', async () => {
  const api=windows(); await openProjectFromHome('/work/app',api)
  expect(api.open).toHaveBeenCalledWith({projectPath:'/work/app'})
  expect(api.close.mock.invocationCallOrder[0]).toBeGreaterThan(api.open.mock.invocationCallOrder[0])
})
it('focuses an existing project and still closes the chooser', async () => {
  const api=windows();api.projects.mockResolvedValue({currentWindowId:'home',items:[{windowId:'project',projectPath:'/work/app'}]})
  await openProjectFromHome('/work/app',api);expect(api.focusProject).toHaveBeenCalledWith('/work/app');expect(api.open).not.toHaveBeenCalled();expect(api.close).toHaveBeenCalledOnce()
})
it('keeps the chooser when transferring fails', async () => {
  const api=windows();api.open.mockResolvedValue({ok:false})
  await expect(openProjectFromHome('/work/app',api)).rejects.toThrow();expect(api.close).not.toHaveBeenCalled()
})

it('passes the replacement choice through the chooser and honors cancellation', async () => {
  const api = windows()
  const decide = vi.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({ replaceCurrent: true, remember: false })
  expect(await openProjectFromHome('/work/app', api, decide)).toBe(false)
  expect(api.open).not.toHaveBeenCalled()
  expect(api.close).not.toHaveBeenCalled()
  expect(await openProjectFromHome('/work/app', api, decide)).toBe(true)
  expect(api.open).toHaveBeenCalledExactlyOnceWith({ projectPath: '/work/app', replaceCurrent: true })
  expect(api.close).toHaveBeenCalledOnce()
})
