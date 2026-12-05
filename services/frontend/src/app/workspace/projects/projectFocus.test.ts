import { expect, it, vi } from 'vitest'
import { projectFocusAction } from './projectFocus'
it('opens a different project in the browser and ignores the current project', () => {
  const open = vi.fn(); const choose = projectFocusAction({ current:'/work/a',embedded:false,open })
  choose('/work/a'); choose(' '); expect(open).not.toHaveBeenCalled()
  choose(' /work/b '); expect(open).toHaveBeenCalledWith('/work/b')
})
it('keeps embedded project activation under shell ownership', () => {
  const open = vi.fn(); const post = vi.spyOn(window.parent,'postMessage').mockImplementation(()=>{})
  projectFocusAction({ current:'/work/a',embedded:true,open })('/work/b')
  expect(open).not.toHaveBeenCalled(); expect(post).toHaveBeenCalledWith({type:'wharness:focus-project',projectPath:'/work/b'},window.location.origin)
  post.mockRestore()
})
