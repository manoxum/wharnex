import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WorkbenchDesk } from './WorkbenchDesk'
import { createPortal } from 'react-dom'
import { useTaskDetailOutlet } from './TaskDetailOutlet'

it('changes the canvas heading while preserving editor and chat drafts across workspace modes', () => {
  const props = { editor: <input aria-label="Editor draft" defaultValue="file contents"/>, agent: <textarea aria-label="Chat draft" defaultValue="pending prompt"/>, utility: <span>Terminal Host</span>, left: null, right: null, assistant: false, onToggleAssistant: vi.fn() }
  const view = render(<WorkbenchDesk {...props} mode="agent"/>)
  expect(screen.getByRole('heading', { name: 'Chat assistente' })).toBeTruthy()
  const editor = screen.getByLabelText('Editor draft')
  const chat = screen.getByLabelText('Chat draft')
  fireEvent.change(chat, { target: { value: 'my unsent message' } })
  view.rerender(<WorkbenchDesk {...props} mode="editor"/>)
  expect(screen.getByRole('heading', { name: 'Editor' })).toBeTruthy()
  expect(screen.getByLabelText('Editor draft')).toBe(editor)
  view.rerender(<WorkbenchDesk {...props} mode="agent"/>)
  expect(screen.getByLabelText('Chat draft')).toBe(chat)
  expect(chat).toHaveProperty('value', 'my unsent message')
  expect(screen.getByText('Terminal Host')).toBeTruthy()
})

function SelectedTask() {
  const outlet = useTaskDetailOutlet()
  return <><aside data-panel-tool="tasks">Task catalogue</aside>{outlet && createPortal(<aside data-task-detail>Selected task details</aside>, outlet)}</>
}

it('keeps task inspection outside the covered conversation when the catalogue owns the canvas', () => {
  const props = { editor: <span>Editor</span>, agent: <span>Conversation</span>, utility: null, left: <SelectedTask/>, right: null, assistant: false, onToggleAssistant: vi.fn() }
  const view = render(<WorkbenchDesk {...props} mode="agent"/>)
  expect(screen.getByText('Selected task details').closest('[data-workbench-centre]')).toBeTruthy()
  view.rerender(<WorkbenchDesk {...props} mode="agent" taskCanvas/>)
  expect(screen.getByText('Selected task details').closest('[data-task-canvas-outlet]')).toBeTruthy()
  expect(screen.getByText('Selected task details').closest('[data-workbench-centre]')).toBeNull()
  expect(screen.getByText('Conversation')).toBeTruthy()
})

it('keeps the operational terminal outside a covered canvas and preserves its input across destinations', () => {
  const props = { editor: <span>Documents</span>, agent: <span>Chat</span>, utility: <input aria-label="Owned terminal input" defaultValue="pending command"/>, left: <aside data-panel-tool="tasks">Tasks</aside>, right: null, assistant: false, onToggleAssistant: vi.fn() }
  const view = render(<WorkbenchDesk {...props} mode="agent"/>)
  const terminal = screen.getByLabelText('Owned terminal input')
  expect(terminal.closest('[data-workbench-centre]')).toBeNull()
  expect(terminal.closest('[data-desk-utility]')).toBeTruthy()
  fireEvent.change(terminal, { target: { value: 'unsent terminal input' } })
  view.rerender(<WorkbenchDesk {...props} mode="agent" taskCanvas/>)
  expect(screen.getByLabelText('Owned terminal input')).toBe(terminal)
  expect(terminal).toHaveProperty('value', 'unsent terminal input')
  view.rerender(<WorkbenchDesk {...props} mode="editor"/>)
  expect(screen.getByLabelText('Owned terminal input')).toBe(terminal)
})
