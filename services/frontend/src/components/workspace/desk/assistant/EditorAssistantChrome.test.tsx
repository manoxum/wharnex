import { useState } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ownCliActivity } from '../../../../lib/engine/activity'
import { bindCliWork, receiveCliWork } from '../../../../lib/engine/work/store'
import { WorkbenchDesk } from '../WorkbenchDesk'
import { useEditorAssistant } from '../../../presentation/workbench/assistant'
function ResidentChat() { const compact = useEditorAssistant(); return <><span data-testid="compact-mode">{String(compact)}</span><textarea aria-label="Resident chat draft" defaultValue="Unsent message"/></> }
it('hides and reopens the assistant without closing its conversation or losing the draft', () => {
  function Desk() { const [visible, setVisible] = useState(true); return <WorkbenchDesk mode="editor" assistant={visible} onToggleAssistant={() => setVisible(value => !value)} editor={<p>Code editor</p>} agent={<ResidentChat/>} utility={<span>Bottom terminal</span>} left={null} right={null}/> }
  render(<Desk/>); const draft = screen.getByRole('textbox', { name: 'Resident chat draft' })
  fireEvent.change(draft, { target: { value: 'Still unsent' } })
  expect(screen.getByTestId('compact-mode').textContent).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: 'Ocultar assistente' }))
  expect(screen.getByRole('button', { name: 'Mostrar assistente' })).toBeTruthy()
  expect(screen.getByLabelText('Resident chat draft')).toBe(draft)
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar assistente' }))
  expect(screen.getByRole('textbox', { name: 'Resident chat draft' })).toBe(draft)
  expect(draft).toHaveProperty('value', 'Still unsent')
  expect(screen.getByText('Bottom terminal')).toBeTruthy()
})
it('uses a quiet hide control rather than closing the chat', () => {
  const toggle = vi.fn()
  render(<WorkbenchDesk mode="editor" assistant onToggleAssistant={toggle} editor={null} agent={<span>Conversation</span>} utility={null} left={null} right={null}/>)
  fireEvent.click(screen.getByRole('button', { name: 'Ocultar assistente' })); expect(toggle).toHaveBeenCalledOnce()
  expect(screen.getByText('Conversation')).toBeTruthy()
})

it('shows the hidden assistant working and then completed without opening it', () => {
  const desk = { mode: 'editor' as const, assistant: false, onToggleAssistant: vi.fn(), editor: null, agent: null, utility: null, left: null, right: null }
  const view = render(<WorkbenchDesk {...desk} assistantActivity={{ working: true, completed: false }}/>)
  const launcher = within(screen.getByRole('button', { name: 'Mostrar assistente' }).parentElement!)
  expect(launcher.getByRole('status').textContent).toMatch(/Chat (em andamento|in progress)/)
  view.rerender(<WorkbenchDesk {...desk} assistantActivity={{ working: false, completed: true }}/>)
  expect(launcher.getByRole('status').textContent).toMatch(/Resposta concluída|Response finished/)
  view.rerender(<WorkbenchDesk {...desk} assistantActivity={{ working: false, completed: false }}/>)
  expect(launcher.queryByRole('status')).toBeNull()
})

it('follows native completion only for the selected hidden CLI chat', () => {
  const scope = { chatId: 'hidden-cli', engine: 'codex' as const }
  const desk = { mode: 'editor' as const, assistant: false, onToggleAssistant: vi.fn(), editor: null, agent: null, utility: null, left: null, right: null }
  const handle = ownCliActivity(scope.chatId)
  bindCliWork(scope, 'native-session')
  const view = render(<WorkbenchDesk {...desk} assistantActivity={{ working: false, completed: false, cli: scope }}/>)
  const launcher = within(screen.getByRole('button', { name: 'Mostrar assistente' }).parentElement!)
  act(() => handle.report('working'))
  expect(launcher.getByRole('status').textContent).toMatch(/Chat (em andamento|in progress)/)

  act(() => {
    handle.report('idle')
    receiveCliWork(scope, 'native-session', { state: 'idle', completed: true, at: new Date().toISOString(), cycleAt: '', summary: '', summaryTruncated: false, tasks: [], tasksAt: '' })
  })
  expect(launcher.getByRole('status').textContent).toMatch(/Resposta concluída|Response finished/)

  view.rerender(<WorkbenchDesk {...desk} assistantActivity={{ working: false, completed: false, cli: { ...scope, chatId: 'another-chat' } }}/>)
  expect(launcher.queryByRole('status')).toBeNull()
  handle.dispose()
})
