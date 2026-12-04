import { afterEach, expect, it, vi } from 'vitest'
import { claimGitAutoFetch } from './autoFetchClaim'

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

it('gives one background fetch turn per project and interval across windows sharing storage', () => {
  const at = 1_000_000
  expect(claimGitAutoFetch('ses_1', 60_000, at)).toBe(true)
  expect(claimGitAutoFetch('ses_1', 60_000, at + 2_000)).toBe(false) // another window, same minute
  expect(claimGitAutoFetch('ses_2', 60_000, at + 2_000)).toBe(true) // another project
  expect(claimGitAutoFetch('ses_1', 60_000, at + 57_000)).toBe(true) // next turn despite timer jitter
  localStorage.setItem('wharnex.git.auto-fetch.ses_1', String(at + 999_999))
  expect(claimGitAutoFetch('ses_1', 60_000, at + 60_000)).toBe(true) // a future stamp (clock change) never blocks
})

it('never fetches from a hidden window', () => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  expect(claimGitAutoFetch('ses_1', 60_000, 1_000_000)).toBe(false)
  expect(localStorage.getItem('wharnex.git.auto-fetch.ses_1')).toBeNull()
})
