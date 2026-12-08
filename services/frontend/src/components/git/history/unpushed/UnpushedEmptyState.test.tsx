import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { GitUnpushedSection } from '../GitUnpushedSection'

afterEach(() => vi.restoreAllMocks())
it.each([true, false])('uses the shared canvas with no push controls for zero commits, upstream=%s', async has_upstream => {
  vi.spyOn(api, 'gitUnpushed').mockResolvedValue({ branch: 'main', upstream: has_upstream ? 'origin/main' : undefined, has_upstream, commits: [] })
  const onWorking = vi.fn(), onHistory = vi.fn(), onFullPush = vi.fn(), onSelectedPush = vi.fn()
  render(<GitUnpushedSection sessionId="s" repository="" remotes={[{ name: 'origin', url: 'https://example.test/repo' }]} disabled={false} fillContainer onWorking={onWorking} onHistory={onHistory} onFullPush={onFullPush} onSelectedPush={onSelectedPush}/>)
  expect(await screen.findByRole('heading', { name: 'Sem commits por publicar' })).toBeTruthy()
  expect(document.querySelector('[data-git-status-state]')).toBeTruthy()
  expect(screen.getByText('main')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Push completo' })).toBeNull()
  expect(screen.queryByRole('button', { name: /Push selecionado/ })).toBeNull()
  expect(screen.queryByText('Branch sincronizada')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Ver alterações locais' }))
  fireEvent.click(screen.getByRole('button', { name: 'Ver histórico' }))
  expect(onWorking).toHaveBeenCalledOnce()
  expect(onHistory).toHaveBeenCalledOnce()
  expect(onFullPush).not.toHaveBeenCalled()
  expect(onSelectedPush).not.toHaveBeenCalled()
  if (!has_upstream) expect(screen.getByText(/ainda não tem upstream/)).toBeTruthy()
})

it('keeps a failed inspection distinct from an empty list', async () => {
  vi.spyOn(api, 'gitUnpushed').mockRejectedValue(new Error('Could not compare branch'))
  render(<GitUnpushedSection sessionId="s" repository="" remotes={[]} disabled={false} fillContainer onFullPush={vi.fn()} onSelectedPush={vi.fn()}/>)
  expect((await screen.findByRole('alert')).textContent).toContain('Could not compare branch')
  expect(screen.queryByRole('heading', { name: 'Sem commits por publicar' })).toBeNull()
})
