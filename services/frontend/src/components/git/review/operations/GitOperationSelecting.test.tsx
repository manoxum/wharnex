import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { GitOperationSelecting } from './GitOperationSelecting'

it('filters repository context without changing selected or unavailable targets', () => {
  const confirm = vi.fn()
  render(<GitOperationSelecting onClose={vi.fn()} operation={{ phase: 'selecting', title: 'Push repositories', detail: 'Choose repositories', onConfirmTargets: confirm, targets: [
    { path: '', label: 'Root', branch: 'main' },
    { path: 'app', label: 'App', branch: 'feature/design' },
    { path: 'missing', label: 'Missing', branch: '', available: false },
  ] }}/>)
  expect(screen.getByRole('checkbox', { name: 'Executar em Missing' }).hasAttribute('disabled')).toBe(true)
  fireEvent.change(screen.getByRole('textbox', { name: 'Find repositories' }), { target: { value: 'feature/design' } })
  expect(screen.queryByRole('checkbox', { name: 'Executar em Root' })).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Executar em App' }))
  expect(confirm).not.toHaveBeenCalled()
  fireEvent.change(screen.getByRole('textbox', { name: 'Find repositories' }), { target: { value: '' } })
  expect((screen.getByRole('checkbox', { name: 'Executar em Root' }) as HTMLInputElement).checked).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: /\(1\)/ }))
  expect(confirm).toHaveBeenCalledWith([''])
})
