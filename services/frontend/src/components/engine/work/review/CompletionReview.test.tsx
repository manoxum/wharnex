import { setLocalePreference } from '../../../../lib/workspace/localization'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CliReviewDialog } from '../ReviewDialog'
import { CliWorkCompletion } from '../WorkCompletion'
import { loadCliReview } from '../../../../lib/engine/work/review'
import { api } from '../../../../lib/transport/http/api'

vi.mock('../../../../lib/engine/work/review', () => ({ loadCliReview: vi.fn() }))
const completion = vi.hoisted(() => ({ at: '', completed: true }))
vi.mock('../../../../lib/engine/work', () => ({ useCliWork: () => ({ state:'idle', native:completion, summary:'Completed a response', tasks:[{status:'pending'}] }) }))
vi.mock('../../../git/review', () => ({
  GitWorktreeChangeRow: ({ file, onOpenDiff }: { file: {path:string}; onOpenDiff: () => void }) => <button onClick={onOpenDiff}>{file.path}</button>,
  WorktreeDiffModal: ({ embedded }: { embedded: boolean }) => <div>File diff {embedded ? 'embedded' : 'separate'}</div>,
  GitDiffReview: () => <div>Committed diff</div>,
}))
beforeEach(() => setLocalePreference('en'))
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); setLocalePreference('pt') })

it('keeps summary, pending files, file diffs and commit diffs in the same bounded dialog', async () => {
  vi.mocked(loadCliReview).mockResolvedValue([{path:'',label:'Root',files:[{path:'a.ts',kind:'change',status:'modified'}],beforeDirty:['existing.ts'],committed:{from:'a'.repeat(40),to:'b'.repeat(40),diff:'patch',truncated:true}}])
  vi.spyOn(api,'gitFileDiff').mockResolvedValue({path:'a.ts',diff:'patch'} as never)
  render(<CliReviewDialog sessionId="session" summary={'Long summary\n'.repeat(500)} onClose={vi.fn()}/>)
  const dialog = screen.getByRole('dialog', { name:'CLI review' })
  expect(dialog.className).toContain('600px')
  expect(dialog.className).toContain('920px')
  fireEvent.click(screen.getByRole('tab',{name:'Changes'}))
  fireEvent.click(await screen.findByRole('button',{name:'a.ts'}))
  expect(await screen.findByText('File diff embedded')).toBeTruthy()
  expect(screen.getByRole('dialog',{name:'CLI review'})).toBe(dialog)
  expect(document.querySelectorAll('dialog')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button',{name:'Back to changes'}))
  expect(screen.getByText(/already had changes before/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button',{name:/Compare commits/}))
  expect(screen.getByText('Committed diff')).toBeTruthy()
  expect(screen.getByRole('dialog',{name:'CLI review'})).toBe(dialog)
  fireEvent.click(screen.getByRole('tab',{name:'Summary'}))
  expect(screen.queryByText('Committed diff')).toBeNull()
  expect(screen.getByText(/may include concurrent edits/)).toBeTruthy()
})

it('does not claim all tasks are completed when the CLI leaves tasks pending', async () => {
  vi.mocked(loadCliReview).mockResolvedValue([])
  completion.at = new Date().toISOString()
  render(<CliWorkCompletion scope={{engine:'codex',chatId:'chat'}} sessionId="session"/>)
  expect(screen.getByRole('status').textContent).toContain('1 task pending')
  fireEvent.click(screen.getByRole('button',{name:'Review changes'}))
  await waitFor(() => expect(screen.getByRole('dialog',{name:'CLI review'})).toBeTruthy())
})

it('hides the compact notice after three minutes while keeping the review available', () => {
  vi.useFakeTimers()
  completion.at = new Date().toISOString()
  const props = { scope: { engine: 'codex' as const, chatId: 'chat' }, sessionId: 'session' }
  const view = render(<CliWorkCompletion {...props}/>)
  act(() => vi.advanceTimersByTime(179_999))
  expect(screen.getByRole('status')).toBeTruthy()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.getByRole('button', { name: 'Review changes' })).toBeTruthy()

  view.rerender(<CliWorkCompletion {...props}/>)
  expect(screen.queryByRole('status')).toBeNull()
  completion.at = new Date().toISOString()
  view.rerender(<CliWorkCompletion {...props}/>)
  expect(screen.getByRole('status')).toBeTruthy()
})
