import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CliAccountsHeader } from './CliAccountsHeader'

it('keeps refresh in the engine header and blocks duplicate refresh while loading', () => {
  const onRefresh = vi.fn()
  const onEngineChange = vi.fn()
  const { rerender } = render(<CliAccountsHeader engine="codex" available loading={false} onRefresh={onRefresh} onEngineChange={onEngineChange}/>)
  const refresh = screen.getByRole('button', { name: 'Atualizar consumo' })
  fireEvent.click(refresh)
  expect(onRefresh).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('tab', { name: 'Claude Code' }))
  expect(onEngineChange).toHaveBeenCalledWith('claude')
  rerender(<CliAccountsHeader engine="claude" available loading onRefresh={onRefresh} onEngineChange={onEngineChange}/>)
  expect(refresh.getAttribute('aria-busy')).toBe('true')
  expect(refresh.hasAttribute('disabled')).toBe(true)
  fireEvent.click(refresh)
  expect(onRefresh).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('tab', { name: 'Claude Code' }).getAttribute('aria-selected')).toBe('true')
})
