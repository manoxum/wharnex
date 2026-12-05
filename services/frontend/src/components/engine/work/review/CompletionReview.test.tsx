import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CliReviewDialog } from '../ReviewDialog'
import { CliWorkCompletion } from '../WorkCompletion'
import { loadCliReview } from '../../../../lib/engine/work/review'
import { api } from '../../../../lib/transport/http/api'

vi.mock('../../../../lib/engine/work/review', () => ({ loadCliReview: vi.fn() }))
vi.mock('../../../../lib/engine/work', () => ({ useCliWork: () => ({ state:'idle',native:{completed:true},summary:'Completed a response',tasks:[{status:'pending'}] }) }))
vi.mock('../../../git/review', () => ({
  GitWorktreeChangeRow: ({ file, onOpenDiff }: { file: {path:string}; onOpenDiff: () => void }) => <button onClick={onOpenDiff}>{file.path}</button>,
  WorktreeDiffModal: ({ embedded }: { embedded: boolean }) => <div>File diff {embedded ? 'embedded' : 'separate'}</div>,
  GitDiffReview: () => <div>Committed diff</div>,
}))
afterEach(() => vi.restoreAllMocks())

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
  render(<CliWorkCompletion scope={{engine:'codex',chatId:'chat'}} sessionId="session"/>)
  expect(screen.getByRole('status').textContent).toContain('1 task pending')
  fireEvent.click(screen.getByRole('button',{name:'Review changes'}))
  await waitFor(() => expect(screen.getByRole('dialog',{name:'CLI review'})).toBeTruthy())
})
