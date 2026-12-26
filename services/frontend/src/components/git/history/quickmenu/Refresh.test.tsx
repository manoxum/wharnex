import { overview, openBadge, deferred } from './scenario'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { announceGitChanged } from '../../../../lib/git/workflow/gitLiveSync'
import { ProjectGitBadge } from '../ProjectGitBadge'
beforeEach(()=>{vi.clearAllMocks();vi.mocked(api.gitOverview).mockResolvedValue(overview())})
  it('refreshes remote refs every five minutes without opening the popup', async () => {
    vi.useFakeTimers()
    vi.mocked(api.gitFetch).mockResolvedValue({ outcome: 'fetched', remote: 'origin' })
    const view = render(<ProjectGitBadge sessionID="ses_1" busy={false}/>)
    try {
      await act(async () => { await Promise.resolve() })
      await act(async () => {
        vi.advanceTimersByTime(4 * 60_000)
      })
      expect(api.gitFetch).not.toHaveBeenCalled()
      await act(async () => {
        vi.advanceTimersByTime(60_000)
        await Promise.resolve()
        await Promise.resolve()
        await Promise.resolve()
      })
      expect(api.gitFetch).toHaveBeenCalledWith('ses_1', 'origin', '')
      expect(vi.mocked(api.gitOverview).mock.calls.length).toBeGreaterThanOrEqual(3)
    } finally {
      view.unmount()
      vi.useRealTimers()
    }
  })


it('preserves a chosen branch across background Git refreshes', async()=>{
  render(<ProjectGitBadge sessionID="ses_1" busy={false}/>);await openBadge()
  fireEvent.click(screen.getByRole('tab',{name:'Branches'}))
  fireEvent.click(screen.getByRole('menuitem',{name:/feature/}))
  const calls=vi.mocked(api.gitOverview).mock.calls.length
  act(()=>announceGitChanged('ses_1'))
  await waitFor(()=>expect(vi.mocked(api.gitOverview).mock.calls.length).toBeGreaterThan(calls))
  expect(document.querySelector('.project-git-picker-trigger')?.textContent).toContain('feature')
})

it('does not expose the previous project Git state while a new project is loading',async()=>{
  const next=deferred<ReturnType<typeof overview>>()
  vi.mocked(api.gitOverview).mockImplementation(async id=>id==='ses_2'?next.promise:overview())
  const view=render(<ProjectGitBadge sessionID="ses_1" busy={false}/>);await openBadge()
  view.rerender(<ProjectGitBadge sessionID="ses_2" busy={false}/>)
  expect(screen.queryByRole('button',{name:'Git: main, projeto v1.2.64.0'})).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Git: sem branch, projeto sem versão'}))
  expect(screen.getByRole('button',{name:'Fetch'}).hasAttribute('disabled')).toBe(true)
  expect(screen.getByText('Loading Git status…')).toBeTruthy()
  await act(async()=>next.resolve({...overview(),project_version:'v2.0.0'}))
  expect(await screen.findByRole('button',{name:'Git: main, projeto v2.0.0'})).toBeTruthy()
})
