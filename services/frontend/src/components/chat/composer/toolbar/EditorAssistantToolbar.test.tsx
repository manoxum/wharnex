import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { EditorAssistantScope } from '../../../presentation/workbench/assistant'
import { ComposerToolbar } from './ComposerToolbar'
it('keeps sending and engine selection visible, with activity controls available on demand', () => {
  const pause = vi.fn(), send = vi.fn(), safety = vi.fn()
  render(<EditorAssistantScope active><ComposerToolbar attachments={<button>Attach file</button>} configuration={<button>Choose engine</button>} safety={<button onClick={safety}>Execution mode</button>} status={<button onClick={pause}>Pause CLI</button>} send={<button onClick={send}>Send message</button>} hint="Enter sends"/></EditorAssistantScope>)
  expect(screen.getByRole('button', { name: 'Choose engine' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Pause CLI' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Assistant activity and controls' }))
  fireEvent.click(screen.getByRole('button', { name: 'Pause CLI' })); expect(pause).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Assistant options' }))
  fireEvent.click(screen.getByRole('button', { name: 'Execution mode' })); expect(safety).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Send message' })); expect(send).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: /Recolher composer/ })).toBeNull()
})
