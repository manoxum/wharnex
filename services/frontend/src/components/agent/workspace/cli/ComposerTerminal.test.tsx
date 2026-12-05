import type { ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session } from '../../../../types'
import { ComposerTerminal } from './ComposerTerminal'
import { initializeCliComposerPanels } from './layout'
import { ComposerFrame, ComposerFoldButton } from '../../../chat/composer/frame'

vi.mock('../../../terminal', () => ({ TerminalWorkspace: ({ visible, panelAction }: { visible: boolean; panelAction?: ReactNode }) => <div data-testid="host-terminal" data-visible={String(visible)}>{panelAction}Terminal Host</div> }))
afterEach(() => localStorage.clear())
const session = { id: 's', project_path: '/p' } as Session

it('independently folds both panes without selector tabs, losing the draft or remounting the human terminal', () => {
  render(<ComposerTerminal session={session}><textarea aria-label="Rascunho" defaultValue="texto"/></ComposerTerminal>)
  expect(screen.queryByRole('tablist')).toBeNull()
  expect(screen.queryByTestId('host-terminal')).toBeNull()
  const draft = screen.getByRole('textbox', { name: 'Rascunho' })
  fireEvent.click(screen.getByRole('button', { name: 'Expandir painel do terminal' }))
  const terminal = screen.getByTestId('host-terminal')
  expect(terminal.dataset.visible).toBe('true')
  const separator = screen.getByRole('separator', { name: 'Redimensionar composer e terminal' })
  expect(separator.getAttribute('aria-orientation')).toBe('vertical')
  fireEvent.keyDown(separator, { key: 'ArrowRight' })
  expect(separator.getAttribute('aria-valuenow')).toBe('55')
  fireEvent.click(screen.getByRole('button', { name: 'Recolher painel do chat' }))
  expect(screen.queryByRole('textbox', { name: 'Rascunho' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Recolher painel do terminal' }))
  expect(terminal.dataset.visible).toBe('false')
  expect(screen.queryByRole('separator')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Expandir painel do chat' }))
  fireEvent.click(screen.getByRole('button', { name: 'Expandir painel do terminal' }))
  expect(screen.getByRole('textbox', { name: 'Rascunho' })).toBe(draft)
  expect(draft).toHaveProperty('value', 'texto')
  expect(screen.getByTestId('host-terminal')).toBe(terminal)
  expect(screen.getByRole('separator', { name: 'Redimensionar composer e terminal' }).getAttribute('aria-valuenow')).toBe('55')
})

it('restores panel disclosure, height and widths for the project', () => {
  const first = render(<ComposerTerminal session={session}><textarea aria-label="draft"/></ComposerTerminal>)
  fireEvent.click(screen.getByRole('button', { name: 'Expandir painel do terminal' }))
  fireEvent.keyDown(screen.getByRole('separator', { name: 'Redimensionar composer e terminal' }), { key: 'ArrowRight' })
  fireEvent.keyDown(screen.getByRole('separator', { name: 'Redimensionar altura dos painéis' }), { key: 'ArrowUp' })
  first.unmount()
  render(<ComposerTerminal session={session}><textarea aria-label="draft"/></ComposerTerminal>)
  expect(screen.getByRole('separator', { name: 'Redimensionar composer e terminal' }).getAttribute('aria-valuenow')).toBe('55')
  expect(screen.getByRole('separator', { name: 'Redimensionar altura dos painéis' }).getAttribute('aria-valuenow')).toBe('232')
  expect(screen.getByTestId('host-terminal').dataset.visible).toBe('true')
})

it('the composer footer fold shares the containing pane disclosure and geometry', () => {
  render(<ComposerTerminal session={session}><ComposerFrame height={180} onHeight={vi.fn()} contentKey="" onSubmit={(event) => event.preventDefault()}>
    <textarea aria-label="draft"/><ComposerFoldButton/>
  </ComposerFrame></ComposerTerminal>)
  expect(screen.queryByRole('separator', { name: 'Redimensionar altura do chat composer' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Recolher composer' }))
  expect(screen.getByRole('button', { name: 'Expandir painel do chat' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Expandir painel do chat' }))
  expect(screen.getByRole('textbox', { name: 'draft' })).toBeTruthy()
})


it('opens both surfaces for a new CLI session and keeps an older session folded when switching back', () => {
  const view = render(<ComposerTerminal session={session}><textarea aria-label="draft"/></ComposerTerminal>)
  fireEvent.click(screen.getByRole('button', { name: 'Recolher painel do chat' }))
  const next = { ...session, id: 'new-cli-chat' }
  initializeCliComposerPanels(next.project_path, next.id)
  view.rerender(<ComposerTerminal session={next}><textarea aria-label="draft"/></ComposerTerminal>)
  expect(screen.getByRole('textbox', { name: 'draft' })).toBeTruthy()
  expect(screen.getByTestId('host-terminal').dataset.visible).toBe('true')
  view.rerender(<ComposerTerminal session={session}><textarea aria-label="draft"/></ComposerTerminal>)
  expect(screen.getByRole('button', { name: 'Expandir painel do chat' })).toBeTruthy()
  expect(screen.queryByRole('textbox', { name: 'draft' })).toBeNull()
})


it('starts with a compact composer and preserves an explicitly resized panel', () => {
  const view = render(<ComposerTerminal session={session}><textarea aria-label="draft"/></ComposerTerminal>)
  const separator = screen.getByRole('separator', { name: 'Redimensionar altura dos painéis' })
  expect(separator.getAttribute('aria-valuenow')).toBe('208')
  for (let i = 0; i < 6; i++) fireEvent.keyDown(separator, { key: 'ArrowUp' })
  view.unmount()
  render(<ComposerTerminal session={session}><textarea aria-label="draft"/></ComposerTerminal>)
  expect(screen.getByRole('separator', { name: 'Redimensionar altura dos painéis' }).getAttribute('aria-valuenow')).toBe('352')
})
