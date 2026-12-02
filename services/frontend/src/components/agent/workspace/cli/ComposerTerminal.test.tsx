import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Session } from '../../../../types'
import { ComposerTerminal } from './ComposerTerminal'

vi.mock('../../../terminal', () => ({ TerminalWorkspace: ({ visible }: { visible: boolean }) => <div data-testid="host-terminal" data-visible={String(visible)}>Terminal Host</div> }))

it('alternates composer and host terminal while keeping both mounted', () => {
  render(<ComposerTerminal session={{ id: 's', project_path: '/p' } as Session}><textarea aria-label="Rascunho" defaultValue="texto"/></ComposerTerminal>)
  expect(screen.queryByTestId('host-terminal')).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Terminal' }))
  expect(screen.getByTestId('host-terminal').dataset.visible).toBe('true')
  const separator = screen.getByRole('separator', { name: 'Redimensionar terminal auxiliar' })
  expect(separator.getAttribute('aria-valuenow')).toBe('300')
  fireEvent.keyDown(separator, { key: 'ArrowUp' })
  expect(separator.getAttribute('aria-valuenow')).toBe('324')
  expect(screen.queryByRole('textbox', { name: 'Rascunho' })).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Chat e terminal' }))
  expect(screen.getByRole('textbox', { name: 'Rascunho' })).toHaveProperty('value', 'texto')
  expect(screen.getByTestId('host-terminal').dataset.visible).toBe('true')
  expect(separator.getAttribute('aria-valuenow')).toBe('324')
  fireEvent.click(screen.getByRole('tab', { name: /^Chat$/ }))
  expect(screen.getByTestId('host-terminal').dataset.visible).toBe('false')
})
