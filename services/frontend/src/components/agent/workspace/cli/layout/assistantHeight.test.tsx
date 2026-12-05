import { fireEvent, render, screen, act } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ComposerTerminal } from '../ComposerTerminal'
import { EditorAssistantScope } from '../../../../presentation/workbench/assistant'
import type { Session } from '../../../../../types'

vi.mock('../../../../terminal', () => ({ TerminalWorkspace: () => null }))
afterEach(() => vi.restoreAllMocks())

it('resizes both ways, keeps the draft, and constrains the composer when its workspace shrinks', () => {
  let workspaceHeight = 700
  let notify = () => {}
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ height: workspaceHeight }) as DOMRect)
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { notify = callback }
    observe() {}
    disconnect() {}
  })
  const session = { id: 'resize', project_path: '/preview' } as Session
  const view = render(<div className="agent-workspace"><EditorAssistantScope active><ComposerTerminal session={session}>
    <textarea aria-label="Draft" defaultValue="Keep this prompt"/>
  </ComposerTerminal></EditorAssistantScope></div>)
  const splitter = screen.getByRole('separator')
  const height = () => Number(splitter.getAttribute('aria-valuenow'))
  expect(height()).toBe(176)
  fireEvent.keyDown(splitter, { key: 'ArrowDown' })
  expect(height()).toBe(152)
  fireEvent.keyDown(splitter, { key: 'ArrowUp' })
  expect(height()).toBe(176)
  fireEvent.keyDown(splitter, { key: 'End' })
  expect(height()).toBe(468)
  workspaceHeight = 420
  act(() => notify())
  expect(height()).toBe(188)
  expect(view.container.querySelector('[data-composer-layout]')).toHaveProperty('style.height', '188px')
  fireEvent.keyDown(splitter, { key: 'Home' })
  expect(height()).toBe(112)
  expect(screen.getByRole('textbox')).toHaveProperty('value', 'Keep this prompt')
  vi.unstubAllGlobals()
})
