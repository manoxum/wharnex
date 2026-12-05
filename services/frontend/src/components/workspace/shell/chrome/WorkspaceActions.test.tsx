import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Session } from '../../../../types'
import { WorkspaceActions } from './WorkspaceActions'

it('keeps project settings and close available in one quiet actions menu', () => {
  const onSettings = vi.fn(), onClose = vi.fn(), onAttention = vi.fn()
  render(<WorkspaceActions session={{ self_evolution: true } as Session} executionMode="protected" automationMode="auto" restartPending={false} restartBlocked={false} busy={false} attention={{ total: 4, urgent: 0, actionable: 2 }} onSettings={onSettings} onClose={onClose} onAttention={onAttention}/>)
  expect(screen.getByText('Self-evolution')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Centro de notificações, 4 alerta/ }))
  expect(onAttention).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: 'Close workspace' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Workspace actions' }))
  fireEvent.click(screen.getByRole('button', { name: 'Project settings' }))
  expect(onSettings).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Workspace actions' }))
  fireEvent.click(screen.getByRole('button', { name: 'Close workspace' }))
  expect(onClose).toHaveBeenCalledOnce()
})
