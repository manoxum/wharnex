import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WorkbenchDesk } from '../WorkbenchDesk'
import { useEditorAssistant } from '../../../presentation/workbench/assistant'
function ResidentChat() { const compact = useEditorAssistant(); return <><span data-testid="compact-mode">{String(compact)}</span><textarea aria-label="Resident chat draft" defaultValue="Unsent message"/></> }
it('hides and reopens the assistant without closing its conversation or losing the draft', () => {
  function Desk() { const [visible, setVisible] = useState(true); return <WorkbenchDesk mode="editor" assistant={visible} onToggleAssistant={() => setVisible(value => !value)} editor={<p>Code editor</p>} agent={<ResidentChat/>} utility={<span>Bottom terminal</span>} left={null} right={null}/> }
  render(<Desk/>); const draft = screen.getByRole('textbox', { name: 'Resident chat draft' })
  fireEvent.change(draft, { target: { value: 'Still unsent' } })
  expect(screen.getByTestId('compact-mode').textContent).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: 'Hide editor assistant' }))
  expect(screen.getByRole('button', { name: 'Show editor assistant' })).toBeTruthy()
  expect(screen.getByLabelText('Resident chat draft')).toBe(draft)
  fireEvent.click(screen.getByRole('button', { name: 'Show editor assistant' }))
  expect(screen.getByRole('textbox', { name: 'Resident chat draft' })).toBe(draft)
  expect(draft).toHaveProperty('value', 'Still unsent')
  expect(screen.getByText('Bottom terminal')).toBeTruthy()
})
it('uses a quiet hide control rather than closing the chat', () => {
  const toggle = vi.fn()
  render(<WorkbenchDesk mode="editor" assistant onToggleAssistant={toggle} editor={null} agent={<span>Conversation</span>} utility={null} left={null} right={null}/>)
  fireEvent.click(screen.getByRole('button', { name: 'Hide editor assistant' })); expect(toggle).toHaveBeenCalledOnce()
  expect(screen.getByText('Conversation')).toBeTruthy()
})
