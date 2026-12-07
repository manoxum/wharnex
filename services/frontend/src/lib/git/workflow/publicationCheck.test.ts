import { beforeEach, describe, expect, it, vi } from 'vitest'
import { confirmGitPublication } from './publicationCheck'

const { read, confirm } = vi.hoisted(() => ({ read: vi.fn(), confirm: vi.fn() }))
vi.mock('../../transport/http/apiRequest', () => ({ request: read }))
vi.mock('../../desktop', () => ({ confirmDialog: confirm }))

describe('the Git publication warning before starting a WHX request', () => {
  beforeEach(() => vi.clearAllMocks())

  it('continues without a prompt when Git is clean', async () => {
    read.mockResolvedValueOnce({ repositories: [] })
    expect(await confirmGitPublication('session')).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
  })

  it('does not interrupt the request for commits awaiting push or a missing remote ref', async () => {
    read.mockResolvedValueOnce({ repositories: [
      { path: '', branch: 'main', upstream: 'origin/main', outgoing: 2 },
      { path: 'services/app', branch: 'feature', uncompared: true },
    ] })
    expect(await confirmGitPublication('session')).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
  })

  it('asks for a commit when a submodule has edits even though its branch is published', async () => {
    read.mockResolvedValueOnce({ repositories: [{ path: 'services/app', branch: 'main', uncommitted: true }] })
    confirm.mockResolvedValueOnce(false)
    expect(await confirmGitPublication('session')).toBe(false)
    expect(confirm.mock.lastCall?.[0].message).toContain('services/app (main) · alterações sem commit')
  })

  it('identifies the submodule, branch, and outgoing commits and respects cancel', async () => {
    read.mockResolvedValueOnce({ repositories: [
      { path: '', branch: 'main', uncommitted: true },
      { path: 'services/app', branch: 'feature', upstream: 'origin/feature', outgoing: 2 },
    ] })
    confirm.mockResolvedValueOnce(false)
    expect(await confirmGitPublication('session')).toBe(false)
    const message = confirm.mock.lastCall?.[0].message
    expect(message).toContain('Repositório principal (main) · alterações sem commit')
    expect(message).toContain('services/app (feature → origin/feature) · 2 commits por enviar')
    expect(message).toContain('Faça commit das alterações que quer preservar')
    expect(read).toHaveBeenLastCalledWith('/api/sessions/session/git/publication-check', { cache: 'no-store', signal: expect.any(AbortSignal) })
  })

  it('reports an unavailable measurement and allows an explicit continuation', async () => {
    read.mockRejectedValueOnce(new Error('request failed'))
    confirm.mockResolvedValueOnce(true)
    expect(await confirmGitPublication('session')).toBe(true)
    expect(confirm.mock.lastCall?.[0].message).toContain('Não foi possível verificar o estado Git completo.')
  })
})
