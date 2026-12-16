import type { ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session } from '../../../../types'
import { ComposerTerminal } from './ComposerTerminal'
import { initializeCliComposerPanels } from './layout'
import { EditorAssistantScope } from '../../../presentation/workbench/assistant'
vi.mock('../../../terminal', () => ({ TerminalWorkspace: ({ visible, panelAction }: { visible: boolean; panelAction?: ReactNode }) => <div data-testid="retained-terminal" data-visible={String(visible)}>{panelAction}Host terminal</div> }))
afterEach(() => localStorage.clear())
it('removes the assistant terminal affordance while retaining its PTY view and draft for the main workspace', () => {
  const session = { id: 'assistant-cli', project_path: '/work/demo' } as Session
  initializeCliComposerPanels(session.project_path, session.id)
  const content = (active: boolean) => <EditorAssistantScope active={active}><ComposerTerminal session={session}><textarea aria-label="Assistant draft" defaultValue="Keep my prompt"/></ComposerTerminal></EditorAssistantScope>
  const view = render(content(false))
  const draft = screen.getByRole('textbox', { name: 'Assistant draft' }), terminal = screen.getByTestId('retained-terminal')
  const stored = JSON.stringify({ ...localStorage })
  view.rerender(content(true))
  expect(screen.queryByRole('button', { name: /painel do terminal/ })).toBeNull()
  expect(screen.getByTestId('retained-terminal')).toBe(terminal)
  expect(terminal.dataset.visible).toBe('false')
  expect(screen.getByRole('textbox', { name: 'Assistant draft' })).toBe(draft)
  fireEvent.keyDown(screen.getByRole('separator', { name: 'Redimensionar altura dos painéis' }), { key: 'ArrowUp' })
  expect(JSON.stringify({ ...localStorage })).toBe(stored)
  view.rerender(content(false))
  expect(terminal.dataset.visible).toBe('true')
  expect(screen.getByRole('button', { name: 'Recolher painel do terminal' })).toBeTruthy()
  expect(draft).toHaveProperty('value', 'Keep my prompt')
})

it('does not initialize a hidden Host terminal when first opened inside the editor assistant', () => {
  const session = { id: 'fresh-assistant', project_path: '/work/fresh' } as Session
  initializeCliComposerPanels(session.project_path, session.id)
  const view = render(<EditorAssistantScope active><ComposerTerminal session={session}><textarea aria-label="New draft"/></ComposerTerminal></EditorAssistantScope>)
  expect(screen.queryByTestId('retained-terminal')).toBeNull()
  expect(screen.queryByRole('button', { name: /painel do terminal/ })).toBeNull()
  view.rerender(<EditorAssistantScope active={false}><ComposerTerminal session={session}><textarea aria-label="New draft"/></ComposerTerminal></EditorAssistantScope>)
  expect(screen.getByTestId('retained-terminal').dataset.visible).toBe('true')
})

it('switches the side assistant between the composer and the Host terminal', () => {
  const session = { id: 'switch-assistant', project_path: '/work/switch' } as Session
  render(<EditorAssistantScope active><ComposerTerminal session={session}><textarea aria-label="Switch draft" defaultValue="keep"/></ComposerTerminal></EditorAssistantScope>)
  expect(screen.queryByTestId('retained-terminal')).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: /Terminal/ }))
  expect(screen.getByTestId('retained-terminal').dataset.visible).toBe('true')
  fireEvent.click(screen.getByRole('tab', { name: /Composer/ }))
  expect(screen.getByTestId('retained-terminal').dataset.visible).toBe('false')
  expect(screen.getByRole('textbox', { name: 'Switch draft' })).toHaveProperty('value', 'keep')
})
