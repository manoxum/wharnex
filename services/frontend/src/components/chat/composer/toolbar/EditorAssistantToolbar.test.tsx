import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { EditorAssistantScope } from '../../../presentation/workbench/assistant'
import { ComposerToolbar } from './ComposerToolbar'
it('keeps sending, engine selection and status visible, with activity available on demand', () => {
  const pause = vi.fn(), send = vi.fn(), safety = vi.fn()
  render(<EditorAssistantScope active><ComposerToolbar attachments={<button>Attach file</button>} configuration={<button>Choose engine</button>} safety={<button onClick={safety}>Execution mode</button>} status={<button onClick={pause}>Pause CLI</button>} activity={<span>Working in project</span>} send={<button onClick={send}>Send message</button>} hint="Enter sends"/></EditorAssistantScope>)
  expect(screen.getByRole('button', { name: 'Choose engine' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Pause CLI' })).toBeTruthy()
  expect(screen.queryByText('Working in project')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Assistant activity and controls' }))
  expect(screen.getByText('Working in project')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Pause CLI' })); expect(pause).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Assistant options' }))
  fireEvent.click(screen.getByRole('button', { name: 'Execution mode' })); expect(safety).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Send message' })); expect(send).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: /Recolher composer/ })).toBeNull()
})

it('exposes account, cache, context and prompt warnings without opening a popover', () => {
  render(<EditorAssistantScope active><ComposerToolbar
    attachments={<button>Attach file</button>}
    configuration={<button>Prompt warnings</button>}
    status={<><span aria-label="Account usage">5h 100% · week 7%</span><span aria-label="Prompt cache">frio</span><span role="meter" aria-label="Context usage" aria-valuenow={22}>22%</span></>}
    send={<button>Send message</button>} hint="Enter sends"/>
  </EditorAssistantScope>)
  const status = screen.getByRole('group', { name: 'Consumo e estado' })
  expect(status.contains(screen.getByLabelText('Account usage'))).toBe(true)
  expect(status.contains(screen.getByLabelText('Prompt cache'))).toBe(true)
  expect(status.contains(screen.getByRole('meter', { name: 'Context usage' }))).toBe(true)
  expect(screen.getByRole('button', { name: 'Prompt warnings' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Assistant activity and controls' })).toBeNull()
})
