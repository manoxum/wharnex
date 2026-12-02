import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NativeSessionPicker } from './NativeSessionPicker'
afterEach(() => { delete window.wharnessDesktop })
it('associates a legacy chat only after the human selects a session from its account and project', async () => {
  const item = { session_id: '123e4567-e89b-12d3-a456-426614174000', title: 'Trabalho' }
  const nativeSessions = vi.fn().mockResolvedValue([item])
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { nativeSessions } } })
  const onSelect = vi.fn()
  render(<NativeSessionPicker engine="codex" accountId="default" projectPath="/project" onSelect={onSelect}/>)
  expect(nativeSessions).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Escolher sessão guardada' }))
  await screen.findByRole('option', { name: 'Trabalho · 123e4567' })
  expect(onSelect).not.toHaveBeenCalled()
  expect(nativeSessions).toHaveBeenCalledWith({ engine: 'codex', accountId: 'default', projectPath: '/project' })
  fireEvent.change(screen.getByRole('combobox'), { target: { value: item.session_id } })
  expect(onSelect).toHaveBeenCalledWith(item)
})
